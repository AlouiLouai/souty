"use client";

import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { WORD_BY_LABEL } from "@souty/vocabulary";
import { SignAvatar } from "@/components/listen/SignAvatar";
import { ValidatedMark, VoteButtons } from "@/components/VoteButtons";
import { Button } from "@/components/ui/button";
import { useVotes } from "@/hooks/useVotes";
import { AVATAR_COLORS, SENTENCE_SIGNS, wordAvatar } from "@/lib/avatar";
import { isValidated, type Vote } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface SignGuideProps {
  onClose: () => void;
}

const noop = () => {};

/** Plum outlines under the red: drawn first, wider, so every part gets the same comic outline. */
const HAND_PARTS = (width: number) => (
  <>
    <path d="M17 38 L6 25 M23 33 L14 11 M31 31 L31 5 M38 33 L44.5 21.5 M42 46 L50.5 33" strokeWidth={width} />
    {/* Thumb and index meet in the ring of the OK sign; its hole shows the page. */}
    <circle cx="50" cy="26" r="7.5" fill="none" strokeWidth={width - 3} />
  </>
);
const PALM = "M17 37 C17 28 44 27 45 37 L44 48 C43 52 40 54 38 55 L38 62 L23 62 L23 54 C21 53 19 51 19 48 Z";

/**
 * Tunisia's "all good": a red hand making the OK sign, the flag on its palm,
 * drawn like the avatar (plum outline). Decoration only.
 */
function TounesHand({ className }: { className?: string }) {
  const { outline, flag } = AVATAR_COLORS;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <g stroke={outline} strokeLinecap="round" strokeLinejoin="round" fill={outline}>
        {HAND_PARTS(11)}
        <path d={PALM} strokeWidth={4} />
      </g>
      <g stroke={flag} strokeLinecap="round" strokeLinejoin="round" fill={flag}>
        {HAND_PARTS(7)}
        <path d={PALM} strokeWidth={0} />
      </g>
      {/* The flag: a white disc, a red crescent, a red star. */}
      <circle cx="31" cy="42" r="7.5" fill="white" stroke={outline} strokeWidth={1.2} />
      <circle cx="31" cy="42" r="5.4" fill={flag} />
      <circle cx="32.6" cy="42" r="4.4" fill="white" />
      <path
        d="M33.30 39.40 L33.92 41.15 L35.77 41.20 L34.30 42.32 L34.83 44.10 L33.30 43.05 L31.77 44.10 L32.30 42.32 L30.83 41.20 L32.68 41.15 Z"
        fill={flag}
      />
      {/* Comic shine on the raised fingers. */}
      <path d="M30.6 9 L30.7 17 M16.5 15 L18.8 21" stroke="white" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
    </svg>
  );
}

/** True once the element is near the screen, false again when it scrolls far away. */
function useNearScreen<T extends Element>() {
  const ref = useRef<T | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry?.isIntersecting ?? false), {
      rootMargin: "200px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, near] as const;
}

/** How long a voted card takes to fly off, in ms; matches `duration-500` below. */
const SWIPE_MS = 500;

interface SignTileProps {
  label: string;
  votes: ReturnType<typeof useVotes>;
  /** Set once voted: the card flies off, right for "right", left for "wrong". */
  leaving?: Vote;
  onVoted: (label: string, vote: Vote) => void;
}

/** One sign: the avatar signing it over and over, its word, and the two vote buttons. */
function SignTile({ label, votes, leaving, onVoted }: SignTileProps) {
  const word = WORD_BY_LABEL[label] ?? label;
  // Only the tiles on screen sign: a dozen avatars moving at once is too much for a phone.
  const [ref, near] = useNearScreen<HTMLDivElement>();
  return (
    <div
      ref={ref}
      // Like a card swiped away: thrown to the side, turning, and fading.
      style={
        leaving
          ? { transform: `translateX(${leaving === "yes" ? 130 : -130}%) rotate(${leaving === "yes" ? 18 : -18}deg)`, opacity: 0 }
          : undefined
      }
      className={cn(
        "relative transition-[transform,opacity] duration-500 ease-in",
        leaving && "pointer-events-none z-10"
      )}
    >
      <div className="relative flex w-full animate-fade-in-up flex-col items-center gap-1 rounded-3xl border-2 border-border bg-card p-2.5">
        <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-background">
          {near && (
            <SignAvatar
              sentence={wordAvatar(label)}
              playKey={0}
              onWord={noop}
              loop
              caption={false}
              controls={false}
              className="h-full"
              stageClassName="h-full w-full rounded-none border-0 shadow-none"
            />
          )}
          {/* The vote, stamped on the card as it goes. */}
          {leaving && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute flex h-20 w-20 animate-pop-in items-center justify-center rounded-full border-4 border-white text-white shadow-lg",
                leaving === "yes" ? "bg-mint" : "bg-[#E70013]"
              )}
            >
              {leaving === "yes" ? <Check className="h-11 w-11" strokeWidth={3.5} /> : <X className="h-11 w-11" strokeWidth={3.5} />}
            </span>
          )}
        </span>
        <span
          lang="ar"
          className={cn(
            "flex min-h-[3.5rem] w-full items-center justify-center text-balance text-center font-display font-extrabold leading-tight text-foreground",
            word.length > 12 ? "text-xl" : "text-2xl"
          )}
        >
          {word}
        </span>
        {votes.enabled && isValidated(votes.tallies[label]) && (
          <ValidatedMark className="absolute right-1 top-1 h-7 w-7" />
        )}
      </div>
      {/* Two round buttons in the bottom corners of the picture, over the tile: green right, red wrong. */}
      {votes.enabled && (
        <VoteButtons
          label={label}
          word={word}
          mine={votes.mine[label]}
          colored
          onVoted={(vote) => onVoted(label, vote)}
          className="pointer-events-none absolute inset-x-3 top-3 aspect-square items-end justify-between p-1.5"
        />
      )}
    </div>
  );
}

/**
 * The sign check: every sign of the four sentences, in their order, two to a
 * row, each signed by the avatar over and over. Under each sign, a green
 * button says its word is right and a red one that it is wrong; like a card
 * swiped away, the sign then flies off, right or left, and the others close
 * up. Once all are voted, one button brings them back. A word enough users
 * agree on carries the blue mark.
 */
export default function SignGuide({ onClose }: SignGuideProps) {
  const votes = useVotes();
  /** Signs flying off, with their vote. */
  const [leaving, setLeaving] = useState<Readonly<Record<string, Vote>>>({});
  /** Signs voted on this visit, gone from the list. */
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const remove = (label: string) => {
    setGone((g) => new Set(g).add(label));
    setLeaving((l) => {
      const rest = { ...l };
      delete rest[label];
      return rest;
    });
  };
  const onVoted = (label: string, vote: Vote) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return remove(label);
    setLeaving((l) => ({ ...l, [label]: vote }));
    timers.current.push(window.setTimeout(() => remove(label), SWIPE_MS));
  };

  const shown = SENTENCE_SIGNS.flat().filter((label) => !gone.has(label));

  return (
    <div className="safe-top safe-x safe-bottom mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between px-1 py-1">
        <TounesHand className="h-14 w-14" />
        <Button variant="outline" size="icon" className="h-12 w-12" onClick={onClose} aria-label="سكّر">
          <X className="h-6 w-6" strokeWidth={2.6} />
        </Button>
      </header>

      {shown.length > 0 ? (
        <div
          dir="rtl"
          className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto overflow-x-hidden px-1 pb-2 pt-2"
        >
          {shown.map((label) => (
            <SignTile key={label} label={label} votes={votes} leaving={leaving[label]} onVoted={onVoted} />
          ))}
        </div>
      ) : (
        // Every sign voted: bring them all back.
        <div className="flex flex-1 items-center justify-center">
          <Button
            size="icon"
            className="h-24 w-24 rounded-full"
            onClick={() => setGone(new Set())}
            aria-label="رجّع الإشارات الكل"
          >
            <RotateCcw className="h-11 w-11" strokeWidth={2.4} />
          </Button>
        </div>
      )}
    </div>
  );
}
