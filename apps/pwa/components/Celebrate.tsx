/**
 * Feedback pictures shared by the lessons and the counter: a burst of stars
 * for a success, and rings spreading out for "something is coming". All
 * decorative (`aria-hidden`), all CSS, and all still for users who asked
 * for less motion (see globals.css).
 */
import type { CSSProperties } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const BURST_COLORS = ["fill-sun", "fill-harissa", "fill-mint", "fill-lilac", "fill-pink"] as const;

/**
 * Stars flying out from the middle of whatever holds it (place it in a
 * `relative` box). Remount it, with a new `key`, to fire it again.
 */
export function StarBurst({ count = 12, distance = 130, className }: { count?: number; distance?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 z-30 flex items-center justify-center", className)}>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 2 ? 0.25 : 0);
        const reach = distance * (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.75 : 0.55);
        const style = {
          "--bx": `${Math.round(Math.cos(angle) * reach)}px`,
          "--by": `${Math.round(Math.sin(angle) * reach)}px`,
          "--br": `${i % 2 ? 160 : -160}deg`,
          animationDelay: `${(i % 4) * 40}ms`,
        } as CSSProperties;
        return (
          <Star
            key={i}
            style={style}
            className={cn(
              "absolute animate-burst text-foreground",
              i % 3 === 0 ? "h-8 w-8" : "h-5 w-5",
              BURST_COLORS[i % BURST_COLORS.length]
            )}
            strokeWidth={1.8}
          />
        );
      })}
    </span>
  );
}

/** Rings spreading out from the middle of whatever holds it: sound, or a call for attention. */
export function Ripples({ className, ringClassName = "border-highlight" }: { className?: string; ringClassName?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      {[0, 530, 1060].map((delay) => (
        <span
          key={delay}
          style={{ animationDelay: `${delay}ms` }}
          className={cn("absolute inset-0 animate-ripple rounded-full border-4", ringClassName)}
        />
      ))}
    </span>
  );
}
