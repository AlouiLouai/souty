"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Rabbit, Turtle } from "lucide-react";
import { ProgressPills } from "@/components/Pictograms";
import { Button } from "@/components/ui/button";
import {
  avatarUrl,
  avatarView,
  drawAvatar,
  frameAt,
  motionSeconds,
  wordAt,
  type AvatarMotion,
  type AvatarName,
  type AvatarWord,
} from "@/lib/avatar";
import { cn } from "@/lib/utils";

/** The slow speed, for a sign that went by too fast. */
const SLOW = 0.5;
/** With `loop`, the still pause before the sign starts again. */
const LOOP_PAUSE_S = 0.8;

const LABELS = {
  slow: "بالشوية",
  normal: "بالسرعة العادية",
  loading: "قاعد يحضّر الإشارات",
  failed: "ما نجمش يحضّر الإشارات",
} as const;

const motions = new Map<AvatarName, Promise<AvatarMotion>>();

/** A motion, fetched once; the service worker keeps it for offline use. */
export function loadAvatar(name: AvatarName): Promise<AvatarMotion> {
  let motion = motions.get(name);
  if (!motion) {
    motion = fetch(avatarUrl(name)).then((res) => {
      if (!res.ok) throw new Error(`Failed to fetch ${avatarUrl(name)}: ${res.status}`);
      return res.json() as Promise<AvatarMotion>;
    });
    motion.catch(() => motions.delete(name));
    motions.set(name, motion);
  }
  return motion;
}

interface SignAvatarProps {
  /** The motion to sign: a clerk's sentence, or one sign of the children's lessons. */
  sentence: AvatarName;
  /** Bumped to play the sentence again from the start. */
  playKey: number;
  /** The word being signed (its sign label), or null between words and at the end. */
  onWord: (label: string | null) => void;
  /** Called once the whole sentence is signed; with `loop`, at each end. */
  onEnd?: () => void;
  /** Shown over the stage once the sentence is signed, such as a way to play it again. */
  atRest?: ReactNode;
  /** Only the head and the hands, drawn bigger: for one hand shape, such as a letter. */
  close?: boolean;
  /** Sign it again and again, with a short still pause between. */
  loop?: boolean;
  /** Start at half speed. */
  startSlow?: boolean;
  /** Write the word being signed under the stage. */
  caption?: boolean;
  /** Show the button that slows it down. */
  controls?: boolean;
  /** Classes for the square stage, such as its width. */
  stageClassName?: string;
  className?: string;
}

/**
 * A drawn character signing a clerk's whole sentence (S2 or S4), the word
 * being signed written under it; or one sign of the children's lessons,
 * close up and over and over. It can be slowed to half speed.
 */
export function SignAvatar({
  sentence,
  playKey,
  onWord,
  onEnd,
  atRest,
  close = false,
  loop = false,
  startSlow = false,
  caption = true,
  controls = true,
  stageClassName,
  className,
}: SignAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [motion, setMotion] = useState<AvatarMotion | null>(null);
  const [failed, setFailed] = useState(false);
  const [word, setWord] = useState<AvatarWord | null>(null);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(startSlow);
  const speedRef = useRef(1);
  const onWordRef = useRef(onWord);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    speedRef.current = slow ? SLOW : 1;
    onWordRef.current = onWord;
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    let cancelled = false;
    setMotion(null);
    setFailed(false);
    loadAvatar(sentence).then(
      (m) => !cancelled && setMotion(m),
      () => !cancelled && setFailed(true)
    );
    return () => {
      cancelled = true;
    };
  }, [sentence]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!motion || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const end = motionSeconds(motion);
    let t = 0;
    let last = performance.now();
    let frame = 0;
    let shown: AvatarWord | null = null;
    /** With `loop`, the seconds still to wait at the end before signing again; negative while signing. */
    let pause = -1;

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAvatar(ctx, frameAt(motion, t), avatarView(motion, width / height, close), width, height);
    };
    const show = (next: AvatarWord | null) => {
      if (next === shown) return;
      shown = next;
      setWord(next);
      onWordRef.current(next?.label ?? null);
    };

    setPlaying(true);
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (pause >= 0) {
        pause -= dt;
        if (pause < 0) t = 0;
        frame = requestAnimationFrame(step);
        return;
      }
      t = Math.min(end, t + dt * speedRef.current);
      draw();
      show(wordAt(motion, t));
      if (t < end) {
        frame = requestAnimationFrame(step);
      } else if (loop) {
        show(null);
        onEndRef.current?.();
        pause = LOOP_PAUSE_S;
        frame = requestAnimationFrame(step);
      } else {
        show(null);
        setPlaying(false);
        onEndRef.current?.();
      }
    };
    frame = requestAnimationFrame(step);
    // Keep the still picture sharp when the stage is resized after the end.
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      show(null);
    };
  }, [motion, playKey, close, loop]);

  const index = word && motion ? motion.words.indexOf(word) : -1;

  return (
    <div className={cn("flex w-full flex-col items-center justify-center gap-3", className)}>
      {caption && (
        <span className="flex h-3 items-center">
          {motion && motion.words.length > 1 && index >= 0 && <ProgressPills count={motion.words.length} current={index} />}
        </span>
      )}

      <span
        className={cn(
          "relative flex aspect-square w-[min(22rem,84vw,46dvh)] items-center justify-center overflow-hidden rounded-[2rem] border-2 border-foreground bg-background shadow-[0_5px_0_var(--foreground)]",
          stageClassName
        )}
      >
        <canvas ref={canvasRef} aria-hidden="true" className={cn("h-full w-full", !motion && "invisible")} />
        {!motion && (
          <span role="status" aria-label={failed ? LABELS.failed : LABELS.loading} className="absolute">
            <span className={cn("block h-12 w-12 rounded-full border-4 border-foreground/20 border-t-foreground", !failed && "animate-spin")} />
          </span>
        )}
        {controls && (
          <Button
            variant="outline"
            size="icon"
            className={cn("absolute bottom-2 right-2", slow && "bg-highlight text-highlight-foreground")}
            onClick={() => setSlow((s) => !s)}
            aria-pressed={slow}
            aria-label={slow ? LABELS.normal : LABELS.slow}
          >
            {slow ? <Rabbit className="h-6 w-6" strokeWidth={2.2} /> : <Turtle className="h-6 w-6" strokeWidth={2.2} />}
          </Button>
        )}
        {motion && !playing && atRest}
      </span>

      {caption && (
        <span className="flex h-16 items-center">
          {word && (
            <span
              key={word.label + word.from}
              lang="ar"
              className={cn("animate-pop-in whitespace-nowrap font-display font-extrabold leading-tight text-foreground", word.word.length > 12 ? "text-3xl" : "text-5xl")}
            >
              {word.word}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
