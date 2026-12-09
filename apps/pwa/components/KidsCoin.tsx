import { Hand, Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Arms and hands are drawn twice, plum then colour, which gives them an outline. */
const ARMS = "M22 56C14 54 10 46 10 36M42 56c8-2 12-10 12-20";
const HANDS =
  "M10 32L4 25M10 32L7.5 20M10 32L12.5 20M10 32L16.5 26M10 32v3M54 32l6-7M54 32l2.5-12M54 32l-2.5-12M54 32l-6.5-6M54 32v3";

/** A smiling child with both hands up, signing. Decorative. */
export function SigningChild({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 60c0-9 4-13 10-13s10 4 10 13z" fill="var(--sun)" stroke="var(--plum)" strokeWidth="2" />
      <path d={ARMS} stroke="var(--plum)" strokeWidth="7.5" />
      <path d={ARMS} stroke="var(--sun)" strokeWidth="4" />
      <path d={HANDS} stroke="var(--plum)" strokeWidth="5.4" />
      <path d={HANDS} stroke="var(--skin)" strokeWidth="2.6" />
      <circle cx="32" cy="32" r="14" fill="var(--skin)" stroke="var(--plum)" strokeWidth="2" />
      <path d="M18 31C17 20 24 14 32 14s15 6 14 17c-5-1-8-4-9-8-4 5-11 8-19 8z" fill="var(--plum)" />
      <circle cx="27" cy="34" r="1.8" fill="var(--plum)" />
      <circle cx="37" cy="34" r="1.8" fill="var(--plum)" />
      <path d="M27 38.5c2.5 4 7.5 4 10 0z" fill="var(--paper)" stroke="var(--plum)" strokeWidth="1.6" />
    </svg>
  );
}

const FACE =
  "absolute inset-0 flex items-center justify-center rounded-full [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";

/**
 * The face of the children's lessons button: a coin that keeps turning
 * between a signing child and a hand with a star. Decorative; it fills
 * the round button it sits in.
 */
export function KidsCoin({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("absolute inset-0 [perspective:600px]", className)}>
      <span className="absolute inset-0 animate-coin-turn [transform-style:preserve-3d]">
        <span className={FACE}>
          <span className="absolute inset-1.5 rounded-full border-2 border-dashed border-white/70" />
          <SigningChild className="h-[72%] w-[72%]" />
        </span>
        <span className={cn(FACE, "[transform:rotateY(180deg)]")}>
          <span className="absolute inset-1.5 rounded-full border-2 border-dashed border-white/70" />
          <Hand className="h-1/2 w-1/2" strokeWidth={2.2} />
          <Star className="absolute right-[18%] top-[14%] h-1/4 w-1/4 fill-sun text-foreground" strokeWidth={2} />
        </span>
      </span>
    </span>
  );
}
