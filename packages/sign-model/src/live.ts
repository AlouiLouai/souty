/**
 * Turning a live camera stream into words: resample frames to the model's
 * fps, keep the last window, and decide when a sign is said.
 */

import { windowFeatures, type Frame } from "./features";
import { handCount } from "./landmarks";
import type { SignModelMeta } from "./meta";
import type { SignNet } from "./signnet";

/**
 * Resamples irregular camera frames to a fixed rate, like the notebook does
 * for video clips. The model learned movement at 15 fps, so a slow device
 * repeats a frame to keep time instead of speeding the sign up.
 */
export class FrameSampler {
  private next = -Infinity;
  private readonly step: number;

  constructor(
    fps: number,
    /** A gap longer than this (a paused tab, a stalled camera) restarts sampling. */
    private readonly maxGapMs = 1000,
    /** Upper bound on repeats for one late frame. */
    private readonly maxRepeat = 4
  ) {
    this.step = 1000 / fps;
  }

  /**
   * How many samples this frame fills: 0 if it is early, 1 normally, more if
   * frames were missed. `gap` is true when sampling restarted after a long
   * pause, so the caller should drop its old window.
   */
  offer(timeMs: number): { count: number; gap: boolean } {
    if (timeMs + 1e-6 < this.next) return { count: 0, gap: false };
    const late = timeMs - this.next;
    if (!Number.isFinite(late) || late > this.maxGapMs) {
      const gap = Number.isFinite(late);
      this.next = timeMs + this.step;
      return { count: 1, gap };
    }
    const count = Math.min(this.maxRepeat, Math.floor(late / this.step + 1e-6) + 1);
    this.next += count * this.step;
    if (timeMs + 1e-6 >= this.next) this.next = timeMs + this.step; // fell further behind than maxRepeat
    return { count, gap: false };
  }

  reset() {
    this.next = -Infinity;
  }
}

/** The last `size` sampled frames. */
export class WindowBuffer {
  private readonly frames: Frame[] = [];

  constructor(readonly size: number) {}

  push(frame: Frame) {
    this.frames.push(frame);
    if (this.frames.length > this.size) this.frames.shift();
  }

  get length() {
    return this.frames.length;
  }

  newest(): Frame | undefined {
    return this.frames[this.frames.length - 1];
  }

  /**
   * Exactly `size` frames, oldest first. A short buffer is padded on the
   * left with copies of its oldest frame, like the notebook's evaluation
   * windows (right-aligned: the window ends now).
   */
  window(): Frame[] {
    const first = this.frames[0];
    if (!first) return [];
    return [...Array<Frame>(this.size - this.frames.length).fill(first), ...this.frames];
  }

  /** Drops all but the newest `count` frames. */
  keepNewest(count: number) {
    if (this.frames.length > count) this.frames.splice(0, this.frames.length - count);
  }

  clear() {
    this.frames.length = 0;
  }
}

export interface DecoderOptions {
  readonly labels: readonly string[];
  readonly negativeLabel: string;
  readonly minConfidence: number;
  /**
   * A lower bar for some signs (label -> confidence). Such a sign is said
   * when it is the most likely sign with at least its own bar, even while
   * "no sign" is a little more likely.
   */
  readonly labelMinConfidence?: Readonly<Record<string, number>>;
  readonly consecutiveHits: number;
  /**
   * Labels that may be shown and emitted. Any other class (one the app has
   * no word for) is decoded like a sign, silently: see `SignDecoder`.
   */
  readonly isEmittable?: (label: string) => boolean;
}

export interface DecoderState {
  /** The sign currently winning with enough confidence, or null. */
  readonly label: string | null;
  readonly confidence: number;
  /** 0..1 towards emission. */
  readonly progress: number;
  /** Set on the one update that emits a sign. */
  readonly emitted: string | null;
}

/**
 * Emits a sign once it wins `consecutiveHits` evaluations in a row with at
 * least `minConfidence`. It is not emitted again until another sign or
 * "no sign" has won in between, so holding a sign says it once.
 *
 * A class that is not emittable goes through the same steps without being
 * reported: it takes the place of the last word when it wins clearly, as
 * any other sign would, but a flicker of it does not make the held word be
 * said again. (Counting it as "no sign" did: with the 57 classes retired on
 * 7 December 2026, the replay of Souty.mp4 said a held sign twice.)
 */
export class SignDecoder {
  private candidate: string | null = null;
  private hits = 0;
  private lastEmitted: string | null = null;

  constructor(private readonly options: DecoderOptions) {}

  update(probs: ArrayLike<number>): DecoderState {
    const { labels, negativeLabel, minConfidence, labelMinConfidence, consecutiveHits, isEmittable } = this.options;
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i]! > probs[best]!) best = i;
    // A sign with its own lower bar can win over "no sign" (see `labelMinConfidence`).
    if (labelMinConfidence && labels[best] === negativeLabel) {
      let sign = -1;
      for (let i = 0; i < probs.length; i++) {
        if (labels[i] !== negativeLabel && (sign < 0 || probs[i]! > probs[sign]!)) sign = i;
      }
      const own = sign >= 0 ? labelMinConfidence[labels[sign]!] : undefined;
      if (own !== undefined && probs[sign]! >= own) best = sign;
    }
    const top = labels[best] ?? negativeLabel;
    const confidence = probs[best] ?? 0;
    const isSign = top !== negativeLabel;
    const confident = isSign && confidence >= (labelMinConfidence?.[top] ?? minConfidence);

    // "No sign" winning, or a different sign winning clearly, re-arms the last word.
    if (!isSign || (confident && top !== this.lastEmitted)) this.lastEmitted = null;

    if (!confident) {
      this.candidate = null;
      this.hits = 0;
      return { label: null, confidence, progress: 0, emitted: null };
    }
    this.hits = top === this.candidate ? this.hits + 1 : 1;
    this.candidate = top;

    let emitted: string | null = null;
    if (this.hits >= consecutiveHits && top !== this.lastEmitted) {
      emitted = top;
      this.lastEmitted = top;
    }
    if (!(isEmittable?.(top) ?? true)) return { label: null, confidence, progress: 0, emitted: null };
    const done = top === this.lastEmitted;
    return { label: top, confidence, progress: done ? 1 : this.hits / consecutiveHits, emitted };
  }

  /** The sign that was said (or silently passed) is still winning. */
  get held(): boolean {
    return this.candidate !== null && this.candidate === this.lastEmitted;
  }

  /** Hands left the frame: forget everything, so the same sign can be said again. */
  reset() {
    this.candidate = null;
    this.hits = 0;
    this.lastEmitted = null;
  }
}

const IDLE: DecoderState = { label: null, confidence: 0, progress: 0, emitted: null };

/**
 * The whole live path: camera frames in, decoder state out. Feed it every
 * landmark result; it samples at the model's fps, runs the network every
 * `stride_frames` samples while a hand is visible, and decodes.
 */
export class LiveSignReader {
  private readonly sampler: FrameSampler;
  private readonly buffer: WindowBuffer;
  private readonly decoder: SignDecoder;
  private sinceRun = 0;
  private handlessSamples = 0;
  /** The last reading was the already-said sign, still held. */
  private holding = false;
  private state: DecoderState = IDLE;
  /** The last word said and when (ms), for `repeatGapMs`. */
  private lastSaid: { label: string; at: number } | null = null;

  constructor(
    private readonly net: SignNet,
    private readonly meta: SignModelMeta,
    isEmittable?: (label: string) => boolean,
    /** Hand-less samples (about 200 ms at 15 fps) after which the sign in progress is dropped. */
    private readonly handlessReset = 3,
    /**
     * Samples kept while a sign that was already said is held (4 is about
     * 0.27 s at 15 fps), so the next sign starts from a short window. With
     * 4, the next word comes about 0.7 s after switching signs instead of
     * 2 s; 2 is a little faster but reads moving signs from very short
     * windows.
     */
    private readonly heldWindowFrames = 4,
    /**
     * The same word is not said twice within this long. With a bar of 50%
     * and 2 readings, the replay of Souty.mp4 said «شهادة تكوين» and
     * «عقد كراء» twice: the tracker lost both hands for a moment in the
     * middle of the sign, which resets the decoder. Counted in time, so it
     * holds across such a moment; a sentence rarely repeats a word at once,
     * and a word can still be repeated by waiting this long.
     */
    private readonly repeatGapMs = 1500
  ) {
    if (net.numClasses !== meta.labels.length) {
      throw new Error(`model has ${net.numClasses} outputs but meta lists ${meta.labels.length} labels`);
    }
    if (net.featuresPerFrame !== meta.num_features) throw new Error("model and meta disagree on features");
    this.sampler = new FrameSampler(meta.fps);
    this.buffer = new WindowBuffer(meta.window_frames);
    this.decoder = new SignDecoder({
      labels: meta.labels,
      negativeLabel: meta.negative_label,
      minConfidence: meta.decoding.min_confidence,
      labelMinConfidence: meta.decoding.label_min_confidence,
      consecutiveHits: meta.decoding.consecutive_hits,
      isEmittable,
    });
  }

  /** @returns the current state; `emitted` is set only on the call that emits. */
  push(frame: Frame, timeMs: number): DecoderState {
    const { count, gap } = this.sampler.offer(timeMs);
    if (gap) this.reset(false);
    if (count === 0) return { ...this.state, emitted: null };

    for (let i = 0; i < count; i++) this.buffer.push(frame);
    this.sinceRun += count;

    if (handCount(frame) === 0) {
      this.handlessSamples += count;
      if (this.handlessSamples >= this.handlessReset) {
        this.decoder.reset();
        this.state = IDLE;
      }
      return { ...this.state, emitted: null };
    }
    this.handlessSamples = 0;

    if (this.sinceRun < this.meta.decoding.stride_frames) return { ...this.state, emitted: null };
    this.sinceRun = 0;
    this.state = this.decoder.update(this.net.probabilities(windowFeatures(this.buffer.window())));
    const said = this.state.emitted;
    if (said) {
      if (this.lastSaid?.label === said && timeMs - this.lastSaid.at < this.repeatGapMs) {
        this.state = { ...this.state, emitted: null }; // still the word just said: shown as said, not added again
      } else {
        this.lastSaid = { label: said, at: timeMs };
      }
    }
    const wasHolding = this.holding;
    this.holding = this.decoder.held;
    if (this.holding) {
      // The word is said and its sign is still held: keep only the last
      // moment of it. Otherwise the window refills with up to 2 s of this
      // sign, and the next one cannot win until that has scrolled out. The
      // decoder still remembers the word, so holding does not say it again.
      this.buffer.keepNewest(this.heldWindowFrames);
    } else if (wasHolding) {
      // The said sign just stopped winning: the user moved on. Keep only the
      // frames since the last reading. A short window is padded with its
      // oldest frame, so a leftover frame of the old sign would otherwise
      // fill most of the window and hold the next sign back.
      this.buffer.keepNewest(this.meta.decoding.stride_frames);
    }
    return this.state;
  }

  /** Drops the window and decoding state (camera switched, scanner paused). */
  reset(resetSampler = true) {
    if (resetSampler) this.sampler.reset();
    this.buffer.clear();
    this.decoder.reset();
    this.sinceRun = 0;
    this.handlessSamples = 0;
    this.holding = false;
    this.state = IDLE;
    this.lastSaid = null;
  }
}
