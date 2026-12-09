"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Ban, Hand } from "lucide-react";
import { REST_SHAPE, shapeForSign, type HandShape } from "@souty/vocabulary";
import { ProgressPills } from "@/components/Pictograms";
import { HandDrawing } from "@/components/SignGlyph";
import type { HeardWord } from "@/lib/listen";
import { MEANING_ICONS } from "@/lib/signMeaning";
import { cn } from "@/lib/utils";

/** The hand moving from one sign's shape to the next. */
const MORPH_MS = 520;
/** Each sign held long enough to read it, even for someone seeing it for the first time. */
const HOLD_MS = 1700;
/** A word with no sign shows briefly, crossed out, so nothing is skipped silently. */
const NO_SIGN_MS = 1100;
/** After the last word, before the hand goes back to rest. */
const END_MS = 1400;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function blend(from: HandShape, to: HandShape, t: number): HandShape {
  return to.map((point, i) => {
    const start = from[i] ?? point;
    return [start[0] + (point[0] - start[0]) * t, start[1] + (point[1] - start[1]) * t, start[2] + (point[2] - start[2]) * t];
  });
}

interface SignPlayerProps {
  words: readonly HeardWord[];
  /** Index of the first word to play. */
  from: number;
  /** Index after the last word to play. */
  to: number;
  /** Bumped to play `from`..`to` again; 0 plays nothing. */
  playKey: number;
  /** The word being shown, or null when the hand is at rest. */
  onCurrent: (index: number | null) => void;
  /** Shown over the stage once the hand is back at rest, such as a way to play it again. */
  atRest?: ReactNode;
  className?: string;
}

/**
 * The heard words, signed one after another by a drawn hand: it moves from
 * rest into each sign's hand shape, holds it under its word, then moves on
 * to the next. It shows the hand shape only, not the sign's movement: a
 * recorded video of a Deaf signer replaces it once one exists.
 */
export function SignPlayer({ words, from, to, playKey, onCurrent, atRest, className }: SignPlayerProps) {
  const [shape, setShape] = useState<HandShape>(REST_SHAPE);
  const [index, setIndex] = useState<number | null>(null);
  /** The hand has reached the sign and holds it: it beats gently. */
  const [holding, setHolding] = useState(false);
  const shapeRef = useRef<HandShape>(REST_SHAPE);
  const wordsRef = useRef(words);
  const onCurrentRef = useRef(onCurrent);
  useEffect(() => {
    wordsRef.current = words;
    onCurrentRef.current = onCurrent;
  });

  useEffect(() => {
    if (playKey === 0) return;
    let cancelled = false;
    let frame = 0;
    let timer = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, ms);
      });
    const morph = (target: HandShape) =>
      new Promise<void>((resolve) => {
        const start = shapeRef.current;
        if (reduced) {
          shapeRef.current = target;
          setShape(target);
          resolve();
          return;
        }
        const begin = performance.now();
        const step = (now: number) => {
          if (cancelled) return resolve();
          const t = Math.min(1, (now - begin) / MORPH_MS);
          const next = blend(start, target, ease(t));
          shapeRef.current = next;
          setShape(next);
          if (t < 1) frame = requestAnimationFrame(step);
          else resolve();
        };
        frame = requestAnimationFrame(step);
      });

    const set = (i: number | null) => {
      setIndex(i);
      onCurrentRef.current(i);
    };

    void (async () => {
      for (let i = from; i < to; i++) {
        if (cancelled) return;
        const word = wordsRef.current[i];
        if (!word) break;
        set(i);
        const target = word.label ? shapeForSign(word.label) : null;
        if (target) {
          await morph(target);
          if (cancelled) return;
          setHolding(true);
          await wait(HOLD_MS);
          setHolding(false);
        } else {
          await wait(word.label || word.picture ? HOLD_MS : NO_SIGN_MS);
        }
      }
      if (cancelled) return;
      await wait(END_MS);
      if (cancelled) return;
      set(null);
      await morph(REST_SHAPE);
    })();

    return () => {
      cancelled = true;
      setHolding(false);
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per press of play
  }, [playKey]);

  const word = index === null ? null : words[index];
  const hasShape = !!word?.label && !!shapeForSign(word.label);
  const Meaning = word?.label ? MEANING_ICONS[word.label] : undefined;

  return (
    <div className={cn("flex w-full flex-col items-center justify-center gap-3", className)}>
      {/* Where the sentence is: one pill per word. */}
      <span className="flex h-3 items-center">
        {index !== null && to - from > 1 && <ProgressPills count={to - from} current={index - from} />}
      </span>

      <span className="relative flex aspect-square w-[min(19rem,80vw,44dvh)] items-center justify-center rounded-[2rem] border-2 border-foreground bg-background shadow-[0_5px_0_var(--foreground)]">
        {word && !word.label && word.picture ? (
          /* A phrase shown by its picture alone. */
          <span aria-hidden="true" className="animate-pop-in text-[9rem] leading-none">
            {word.picture}
          </span>
        ) : word && !word.label ? (
          /* A word Souty has no sign for yet. */
          <span aria-hidden="true" className="relative flex animate-pop-in items-center justify-center text-foreground/45">
            <Hand className="h-32 w-32" strokeWidth={1.6} />
            <Ban className="absolute h-44 w-44 text-destructive" strokeWidth={1.8} />
          </span>
        ) : word && !hasShape && Meaning ? (
          /* No hand drawing yet: a picture of what the sign means. */
          <Meaning aria-hidden="true" className="h-40 w-40 animate-pop-in text-foreground" strokeWidth={1.6} />
        ) : (
          <>
            {/* At rest the hand shrinks and fades, so it is not taken for a sign. */}
            <HandDrawing
              shape={shape}
              detailed
              className={cn(
                "transition-[width,height,opacity] duration-500",
                index === null ? "h-[55%] w-[55%] opacity-30" : "h-[90%] w-[90%]",
                holding && "animate-sign-beat"
              )}
            />
            {/* A phrase's picture in the corner, so the hand and what it means are read together. */}
            {word?.picture && (
              <span
                key={index}
                aria-hidden="true"
                className="absolute -right-4 -top-4 flex h-20 w-20 animate-pop-in items-center justify-center rounded-full border-2 border-foreground bg-sun text-5xl shadow-[0_3px_0_var(--foreground)]"
              >
                {word.picture}
              </span>
            )}
            {index === null && atRest}
          </>
        )}
      </span>

      <span className="flex h-16 items-center">
        {word && (
          <span
            key={index}
            lang="ar"
            className={cn(
              "animate-pop-in whitespace-nowrap font-display font-extrabold leading-tight",
              // A long phrase (الخدمات الاجتماعية) stays on one line.
              word.text.length > 12 ? "text-3xl" : "text-5xl",
              word.label || word.picture ? "text-foreground" : "text-foreground/50 line-through decoration-destructive"
            )}
          >
            {word.text}
          </span>
        )}
      </span>
    </div>
  );
}
