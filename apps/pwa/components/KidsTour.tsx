"use client";

import { useEffect, useState, type ComponentType } from "react";
import { ArrowLeft, Play, Pointer, Star, X } from "lucide-react";
import { SignAvatar } from "@/components/listen/SignAvatar";
import { ProgressPills } from "@/components/Pictograms";
import { SignGlyph } from "@/components/SignGlyph";
import { Button } from "@/components/ui/button";
import { kidsAvatar } from "@/lib/avatar";
import { KIDS_LETTERS, type KidsSign } from "@/lib/kidsLessons";
import { cn } from "@/lib/utils";

/** Each scene plays three beats in a loop. */
const BEAT_MS = 1000;
const BEATS = 3;

/** The letters the scenes are acted out with: ب, one finger up, easy to read, then the next one. */
const DEMO: KidsSign = KIDS_LETTERS.find((letter) => letter.label === "7arf_ba") ?? KIDS_LETTERS[0]!;
const DEMO_NEXT: KidsSign = KIDS_LETTERS[KIDS_LETTERS.indexOf(DEMO) + 1] ?? DEMO;

/** The finger that shows where to tap; place it with `className`. */
export function TapFinger({ className }: { className?: string }) {
  return (
    <Pointer
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-20 h-14 w-14 animate-tap fill-white text-foreground drop-shadow",
        className
      )}
      strokeWidth={2}
    />
  );
}

/**
 * What a lesson asks for: the written letter (or the day's name) beside the
 * hand that signs it. Shared by the lessons and this tour, so the tour acts
 * out the real card. `small` is the tour's size; otherwise it fills its box.
 */
export function SignCard({ item, small = false, className }: { item: KidsSign; small?: boolean; className?: string }) {
  const letter = item.kind === "letter";
  return (
    <span
      dir="rtl"
      className={cn(
        "flex items-center justify-center gap-4 rounded-[2rem] border-2 border-foreground bg-card px-4 shadow-[0_5px_0_var(--foreground)]",
        small ? "h-32" : "h-full w-full",
        className
      )}
    >
      <span
        lang="ar"
        aria-hidden="true"
        className={cn(
          "select-none font-display font-extrabold leading-none text-foreground",
          letter ? (small ? "text-7xl" : "text-8xl") : small ? "text-3xl" : "text-4xl"
        )}
      >
        {item.word}
      </span>
      <SignGlyph detailed label={item.label} className={small ? "h-24 w-24" : "aspect-square h-[88%] max-h-36"} />
    </span>
  );
}

interface SceneProps {
  beat: number;
}

/** The card, and the avatar under it signing the letter, slowly, again and again. */
function WatchScene() {
  return (
    <span className="flex flex-col items-center gap-4">
      <SignCard small item={DEMO} className="h-24" />
      <SignAvatar
        sentence={kidsAvatar(DEMO.label)}
        playKey={0}
        onWord={() => undefined}
        close
        loop
        startSlow
        caption={false}
        controls={false}
        stageClassName="w-48"
      />
    </span>
  );
}

/** The sign watched: its star lands, then the arrow is tapped and the next letter comes. */
function NextScene({ beat }: SceneProps) {
  const current = beat === 2 ? DEMO_NEXT : DEMO;
  return (
    <span className="flex flex-col items-center gap-6">
      <span dir="rtl" className="flex items-center gap-3">
        {[DEMO, DEMO_NEXT].map((item) => (
          <span
            key={item.label}
            className={cn(
              "relative flex items-center justify-center rounded-full border-2 border-foreground bg-card transition-all duration-300",
              item === current ? "h-16 w-16 shadow-[0_3px_0_var(--foreground)]" : "h-12 w-12 opacity-60"
            )}
          >
            <span lang="ar" className="font-display text-3xl font-extrabold text-foreground">
              {item.word}
            </span>
            {item === DEMO && beat > 0 && (
              <Star className="absolute -bottom-2 -left-2 h-8 w-8 animate-star-land fill-harissa text-foreground" strokeWidth={2} />
            )}
          </span>
        ))}
      </span>
      <span className="relative">
        <span
          className={cn(
            "flex h-20 w-20 items-center justify-center rounded-full border-2 border-foreground shadow-[0_4px_0_var(--foreground)] transition-colors",
            beat > 0 ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
          )}
        >
          <ArrowLeft className="h-10 w-10" strokeWidth={2.6} />
        </span>
        {beat === 1 && <TapFinger className="-bottom-8 -left-4" />}
      </span>
      <SignCard small item={current} className="h-24" />
    </span>
  );
}

const SCENES: readonly { view: ComponentType<SceneProps>; label: string }[] = [
  // The labels are for screen readers only.
  { view: WatchScene, label: "شوف الحرف واليد اللي تعملو" },
  { view: NextScene, label: "كي تشوف الإشارة تربح نجمة، والسهم يعدّيك للإشارة الجاية" },
];

/**
 * How the lessons work, acted out in two short looping scenes: watch the
 * avatar sign the letter on its card, then win its star and go on with the
 * arrow. Shown the first time, and again from the question mark. The arrow
 * pulses once a scene has played.
 */
export default function KidsTour({ onDone }: { onDone: () => void }) {
  const [scene, setScene] = useState(0);
  /** Beats played since this scene began. */
  const [played, setPlayed] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setPlayed((n) => n + 1), BEAT_MS);
    return () => window.clearInterval(timer);
  }, [scene]);

  const { view: Scene, label } = SCENES[scene]!;
  const last = scene === SCENES.length - 1;
  const NextIcon = last ? Play : ArrowLeft;

  const next = () => {
    if (last) {
      onDone();
      return;
    }
    setScene(scene + 1);
    setPlayed(0);
  };

  return (
    <div className="safe-top safe-x safe-bottom mx-auto flex h-[100dvh] max-w-md flex-col items-center overflow-hidden">
      <header className="flex w-full shrink-0 justify-end px-1 py-1">
        <Button variant="outline" size="icon" className="h-12 w-12" onClick={onDone} aria-label="تعدّى">
          <X className="h-6 w-6" strokeWidth={2.6} />
        </Button>
      </header>

      <div key={scene} className="flex min-h-0 flex-1 animate-fade-in-up flex-col items-center justify-center gap-6">
        <div aria-hidden="true" className="flex h-80 items-center justify-center">
          <Scene beat={played % BEATS} />
        </div>
        <span role="status" className="sr-only">
          {label}
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-center gap-5 pb-4">
        <ProgressPills count={SCENES.length} current={scene} />
        <Button
          onClick={next}
          size="icon"
          className={cn("h-24 w-24", played >= BEATS && "animate-beckon")}
          aria-label={last ? "ابدا" : "كمّل"}
        >
          <NextIcon className="h-11 w-11" strokeWidth={2.8} fill={last ? "currentColor" : "none"} />
        </Button>
      </div>
    </div>
  );
}
