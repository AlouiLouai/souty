"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, Camera, Check, Mic } from "lucide-react";
import { KidsCoin } from "@/components/KidsCoin";
import { cn } from "@/lib/utils";

export type Mode = "sign" | "listen" | "kids" | "guide";

/** Time for the chosen ring to take the stage before its screen opens; matches the transitions below. */
const CHOOSE_MS = 520;
/** Centre-to-centre distance of the middle ring and a side ring, in px: 136 px and 88 px rings overlapping by 16 px. */
const STEP = 96;

interface Ring {
  mode: Mode;
  /** Arabic name, for screen readers only. */
  label: string;
  face: ReactNode;
}

/**
 * In reading order, right to left: the sign check, the conversation in the
 * middle and biggest, the children's lessons. The conversation opens the
 * camera (sign to voice), and a button there switches to the microphone
 * (voice to sign) and back, so two people take turns without coming back here.
 */
const RINGS: readonly Ring[] = [
  {
    mode: "guide",
    label: "تثبّت من الإشارات",
    face: (
      <span className="relative">
        <BookOpen className="h-9 w-9" strokeWidth={2.2} />
        <Check
          className="absolute -bottom-1 -right-1.5 h-5 w-5 rounded-full bg-mint p-0.5 text-white"
          strokeWidth={4}
        />
      </span>
    ),
  },
  {
    mode: "sign",
    label: "ابدأ الحديث: إشارات ← صوت، وصوت ← إشارات",
    face: (
      <span className="flex items-center gap-1">
        <Camera className="h-11 w-11" strokeWidth={2.2} />
        <Mic className="h-11 w-11" strokeWidth={2.2} />
      </span>
    ),
  },
  { mode: "kids", label: "تعلّم الإشارات للصغار", face: <KidsCoin /> },
];

/**
 * The three ways in, as linked rings: the sign check (a book with a check),
 * the conversation (camera and microphone), and the children's lessons (the
 * turning coin).
 * They bob one after another so each reads as a button. A tap sends the
 * chosen ring to the middle, bigger, while the others turn edge-on and
 * vanish into it; then its screen opens. With reduced motion it opens at once.
 */
export default function ModeRings({ onChoose }: { onChoose: (mode: Mode) => void }) {
  const [chosen, setChosen] = useState<Mode | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const choose = (mode: Mode) => {
    if (chosen) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onChoose(mode);
      return;
    }
    navigator.vibrate?.(15);
    setChosen(mode);
    timerRef.current = window.setTimeout(() => onChoose(mode), CHOOSE_MS);
  };

  const chosenIndex = RINGS.findIndex((ring) => ring.mode === chosen);
  const middle = (RINGS.length - 1) / 2;

  return (
    <div dir="rtl" className="relative flex h-44 items-center justify-center [perspective:900px]">
      {RINGS.map((ring, i) => {
        const isChosen = ring.mode === chosen;
        // In a right-to-left row, a later ring sits further left.
        const towardsMiddle = (i - middle) * STEP;
        const towardsChosen = (i - chosenIndex) * STEP;
        const transform = !chosen
          ? undefined
          : isChosen
            ? `translateX(${towardsMiddle}px) scale(1.22)`
            : `translateX(${towardsChosen * 0.6}px) rotateY(90deg) scale(0.7)`;
        return (
          <button
            key={ring.mode}
            type="button"
            onClick={() => choose(ring.mode)}
            aria-label={ring.label}
            style={{
              transform,
              zIndex: isChosen ? 10 : ring.mode === "sign" ? 3 : 1,
              animationDelay: `${i * 260}ms`,
            }}
            className={cn(
              "relative -mx-2 flex shrink-0 items-center justify-center rounded-full border-2 border-foreground shadow-[0_4px_0_var(--foreground)] outline outline-4 outline-background transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)] focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2",
              // Harissa marks one thing per screen: the main use. The others are plum.
              ring.mode === "sign"
                ? "h-[8.5rem] w-[8.5rem] bg-primary text-primary-foreground"
                : "h-[5.5rem] w-[5.5rem] bg-foreground text-background",
              !chosen && "animate-ring-bob",
              chosen && !isChosen && "opacity-0 ease-in"
            )}
          >
            {/* The halo grows to twice the ring: it must not take the taps meant for the rings beside it. */}
            {ring.mode === "sign" && !chosen && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-primary/30 [animation-duration:2s]"
              />
            )}
            {ring.face}
          </button>
        );
      })}
    </div>
  );
}
