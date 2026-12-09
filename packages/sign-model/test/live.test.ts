import { describe, expect, it } from "vitest";
import { FrameSampler, LiveSignReader, SignDecoder, WindowBuffer, type Frame, type SignModelMeta, type SignNet } from "../src";

describe("FrameSampler", () => {
  it("takes every other frame of a 30 fps camera at 15 fps", () => {
    const sampler = new FrameSampler(15);
    const counts = Array.from({ length: 30 }, (_, i) => sampler.offer(i * (1000 / 30)).count);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(15);
    expect(counts.every((c) => c <= 1)).toBe(true);
  });

  it("repeats frames on a slow device so time keeps its scale", () => {
    const sampler = new FrameSampler(15);
    sampler.offer(0);
    expect(sampler.offer(200).count).toBe(3); // 200 ms = 3 samples at 15 fps
  });

  it("reports a long pause as a gap", () => {
    const sampler = new FrameSampler(15);
    sampler.offer(0);
    expect(sampler.offer(5000)).toEqual({ count: 1, gap: true });
    expect(sampler.offer(5000 + 1000 / 15).count).toBe(1);
  });
});

describe("WindowBuffer", () => {
  const f = (id: number): Frame => [Float32Array.of(id), null];

  it("pads a short window on the left with its oldest frame", () => {
    const buf = new WindowBuffer(4);
    buf.push(f(1));
    buf.push(f(2));
    expect(buf.window().map((fr) => fr[0]?.[0])).toEqual([1, 1, 1, 2]);
  });

  it("keeps only the last frames", () => {
    const buf = new WindowBuffer(3);
    for (let i = 1; i <= 5; i++) buf.push(f(i));
    expect(buf.window().map((fr) => fr[0]?.[0])).toEqual([3, 4, 5]);
    expect(buf.newest()?.[0]?.[0]).toBe(5);
  });

  it("keeps only the newest frames when trimmed, and pads from what is left", () => {
    const buf = new WindowBuffer(4);
    for (let i = 1; i <= 4; i++) buf.push(f(i));
    buf.keepNewest(2);
    expect(buf.window().map((fr) => fr[0]?.[0])).toEqual([3, 3, 3, 4]);
    buf.keepNewest(5); // more than it holds: unchanged
    expect(buf.length).toBe(2);
  });

  it("is empty after clear", () => {
    const buf = new WindowBuffer(3);
    buf.push(f(1));
    buf.clear();
    expect(buf.window()).toEqual([]);
  });
});

describe("SignDecoder", () => {
  const labels = ["none", "baladya", "wzara", "untranslated"];
  const make = () =>
    new SignDecoder({
      labels,
      negativeLabel: "none",
      minConfidence: 0.6,
      consecutiveHits: 3,
      isEmittable: (l) => l !== "untranslated",
    });
  const p = (label: string, conf = 0.9) => labels.map((l) => (l === label ? conf : (1 - conf) / 3));

  it("says a sign with its own lower bar, even while \"no sign\" is a little more likely", () => {
    const d = new SignDecoder({ labels, negativeLabel: "none", minConfidence: 0.6, labelMinConfidence: { wzara: 0.35 }, consecutiveHits: 2 });
    const q = (none: number, sign: string, conf: number) => labels.map((l) => (l === "none" ? none : l === sign ? conf : (1 - none - conf) / 2));
    expect(d.update(q(0.5, "wzara", 0.4)).label).toBe("wzara");
    expect(d.update(q(0.5, "wzara", 0.4)).emitted).toBe("wzara");
    // Below its own bar: nothing. Other signs keep the usual bar.
    const e = new SignDecoder({ labels, negativeLabel: "none", minConfidence: 0.6, labelMinConfidence: { wzara: 0.35 }, consecutiveHits: 2 });
    expect(e.update(q(0.6, "wzara", 0.3)).label).toBeNull();
    expect(e.update(q(0.5, "baladya", 0.45)).label).toBeNull();
    expect(e.update(q(0.1, "baladya", 0.5)).label).toBeNull();
  });

  it("emits once after enough confident wins in a row", () => {
    const d = make();
    expect(d.update(p("baladya")).emitted).toBeNull();
    expect(d.update(p("baladya")).progress).toBeCloseTo(2 / 3);
    expect(d.update(p("baladya")).emitted).toBe("baladya");
    for (let i = 0; i < 10; i++) expect(d.update(p("baladya")).emitted).toBeNull();
  });

  it("needs the wins to be consecutive and confident", () => {
    const d = make();
    d.update(p("baladya"));
    d.update(p("baladya"));
    d.update(p("baladya", 0.5));
    d.update(p("baladya"));
    expect(d.update(p("baladya")).emitted).toBeNull();
    expect(d.update(p("baladya")).emitted).toBe("baladya");
  });

  it("says the same sign again after a pause", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    d.update(p("none"));
    d.update(p("baladya"));
    d.update(p("baladya"));
    expect(d.update(p("baladya")).emitted).toBe("baladya");
  });

  it("does not re-arm on a low-confidence flicker", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    d.update(p("wzara", 0.4));
    for (let i = 0; i < 5; i++) expect(d.update(p("baladya")).emitted).toBeNull();
  });

  it("moves on to a different sign", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    d.update(p("wzara"));
    d.update(p("wzara"));
    expect(d.update(p("wzara")).emitted).toBe("wzara");
  });

  it("never emits or shows the negative class or a label without a word", () => {
    const d = make();
    for (let i = 0; i < 10; i++) {
      expect(d.update(p("none")).emitted).toBeNull();
      expect(d.update(p("untranslated"))).toMatchObject({ label: null, progress: 0, emitted: null });
    }
  });

  it("does not say a held sign again after a flicker of a label without a word", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    d.update(p("untranslated", 0.4));
    for (let i = 0; i < 5; i++) expect(d.update(p("baladya")).emitted).toBeNull();
  });

  it("lets a label without a word take the place of the last sign when it wins clearly", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    for (let i = 0; i < 3; i++) d.update(p("untranslated"));
    expect(d.held).toBe(true);
    d.update(p("baladya"));
    d.update(p("baladya"));
    expect(d.update(p("baladya")).emitted).toBe("baladya");
  });

  it("says when the sign already said is still held", () => {
    const d = make();
    d.update(p("baladya"));
    expect(d.held).toBe(false);
    d.update(p("baladya"));
    d.update(p("baladya"));
    expect(d.held).toBe(true);
    d.update(p("baladya", 0.5));
    expect(d.held).toBe(false);
  });

  it("forgets the last sign on reset", () => {
    const d = make();
    for (let i = 0; i < 3; i++) d.update(p("baladya"));
    d.reset();
    d.update(p("baladya"));
    d.update(p("baladya"));
    expect(d.update(p("baladya")).emitted).toBe("baladya");
  });
});

describe("FR-6 LiveSignReader", () => {
  const meta: SignModelMeta = {
    format: "souty-sign-seq/1",
    labels: ["none", "baladya"],
    negative_label: "none",
    window_frames: 32,
    fps: 15,
    num_features: 132,
    decoding: { stride_frames: 2, min_confidence: 0.5, consecutive_hits: 2 },
  };
  /** A network that always reads "baladya" when it is asked. */
  const net = { numClasses: 2, featuresPerFrame: 132, probabilities: () => Float32Array.from([0.1, 0.9]) };
  const hand: Frame = [new Float32Array(63).fill(0.5), null];
  const empty: Frame = [null, null];

  /** Feeds `count` frames at 15 fps from `t` and returns the words said and the next time. */
  function feed(reader: LiveSignReader, frame: Frame, count: number, t: number) {
    const said: string[] = [];
    for (let i = 0; i < count; i++, t += 1000 / 15) {
      const state = reader.push(frame, t);
      if (state.emitted) said.push(state.emitted);
    }
    return { said, t };
  }

  it("does not say the same word again when the hands are lost for a moment", () => {
    const reader = new LiveSignReader(net as unknown as SignNet, meta);
    let step = feed(reader, hand, 6, 0);
    expect(step.said).toEqual(["baladya"]);
    step = feed(reader, empty, 5, step.t); // the tracker loses the hands for 1/3 s: the decoder resets
    step = feed(reader, hand, 6, step.t);
    expect(step.said).toEqual([]);
    step = feed(reader, empty, 20, step.t); // more than 1.5 s after it was said
    expect(feed(reader, hand, 6, step.t).said).toEqual(["baladya"]);
  });

  it("forgets the last word when it is reset", () => {
    const reader = new LiveSignReader(net as unknown as SignNet, meta);
    const step = feed(reader, hand, 6, 0);
    reader.reset();
    expect(feed(reader, hand, 6, step.t).said).toEqual(["baladya"]);
  });
});
