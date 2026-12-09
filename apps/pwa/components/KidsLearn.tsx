"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CircleHelp,
  House,
  LayoutGrid,
  PenLine,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { StarBurst } from "@/components/Celebrate";
import { SigningChild } from "@/components/KidsCoin";
import KidsTour, { SignCard, TapFinger } from "@/components/KidsTour";
import { loadAvatar, SignAvatar } from "@/components/listen/SignAvatar";
import { SignGlyph } from "@/components/SignGlyph";
import { Button } from "@/components/ui/button";
import { kidsAvatar } from "@/lib/avatar";
import {
  KIDS_ITEMS,
  KIDS_LESSONS,
  firstUnlearned,
  loadLearned,
  markTourSeen,
  saveLearned,
  tourSeen,
  type KidsLesson,
  type KidsSign,
} from "@/lib/kidsLessons";
import { cn } from "@/lib/utils";


const LESSON_LOOK: Record<KidsLesson["kind"], { icon: LucideIcon; tint: string }> = {
  letter: { icon: PenLine, tint: "bg-accent" },
  day: { icon: CalendarDays, tint: "bg-lilac" },
};

/** For screen readers only. */
const DONE_LABEL = "برافو";
const STARS_LABEL = "النجوم اللي ربحتهم:";
const DAYS_LABEL = "أيام الأسبوع";

/** A lesson's name, for screen readers only: its first and last letter, or the week. */
function lessonLabel(lesson: KidsLesson): string {
  if (lesson.kind === "day") return DAYS_LABEL;
  return `الحروف: من ${lesson.signs[0]!.word} لـ ${lesson.signs[lesson.signs.length - 1]!.word}`;
}

/** A written letter (or a day's name), in the display face. */
function Letter({ letter, className }: { letter: string; className?: string }) {
  return (
    <span lang="ar" aria-hidden="true" className={cn("select-none font-display font-extrabold leading-none text-foreground", className)}>
      {letter}
    </span>
  );
}

/** How an item shows where there is little room (track, lesson card, trophy): a letter as itself, a day as its hand. */
function Face({ item, className }: { item: KidsSign; className?: string }) {
  return item.kind === "letter" ? (
    <Letter letter={item.word} className={className} />
  ) : (
    <span aria-hidden="true" className={cn("inline-flex", className)}>
      <SignGlyph label={item.label} className="h-[1.5em] w-[1.5em]" />
    </span>
  );
}

interface LessonProps {
  lesson: KidsLesson;
  /** Index of the sign to begin with. */
  start: number;
  learned: ReadonlySet<string>;
  onLearned: (label: string) => void;
  /** The last sign was passed, with its star or without. */
  onFinish: () => void;
}

/** The lesson's signs in a row: the one being learned is big, the ones won carry a star. */
function SignTrack({ lesson, index, learned }: { lesson: KidsLesson; index: number; learned: ReadonlySet<string> }) {
  return (
    <ol dir="rtl" className="flex shrink-0 flex-wrap items-center justify-center gap-1.5">
      {lesson.signs.map((sign, i) => {
        const current = i === index;
        const won = learned.has(sign.label);
        return (
          <li
            key={sign.label}
            aria-label={sign.word}
            aria-current={current ? "step" : undefined}
            className={cn(
              "relative flex items-center justify-center rounded-full border-2 transition-all duration-300",
              current
                ? "h-12 w-12 border-foreground bg-card shadow-[0_3px_0_var(--foreground)]"
                : won
                  ? "h-9 w-9 border-foreground bg-accent"
                  : "h-9 w-9 border-dashed border-foreground/40 bg-card opacity-60"
            )}
          >
            <Face item={sign} className={current ? "text-2xl" : "text-lg"} />
            {won && (
              <Star
                aria-hidden="true"
                className="absolute -bottom-1 -left-1 h-4 w-4 fill-harissa text-foreground"
                strokeWidth={2}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * One sign at a time, on one screen, with no sound and no camera: the card
 * says what is signed (the letter or the day, and its hand shape), and the
 * avatar under it signs it close up, again and again, slowly at first. Once
 * the child has watched it through, its star is won and the arrow beckons
 * to the next sign.
 */
function Lesson({ lesson, start, learned, onLearned, onFinish }: LessonProps) {
  const [index, setIndex] = useState(start);
  /** The sign has been signed through once on this card. */
  const [watched, setWatched] = useState(false);
  const sign = lesson.signs[index]!;

  // Every sign of the lesson fetched at once: the next card starts signing at once, and works offline later.
  useEffect(() => {
    for (const item of lesson.signs) loadAvatar(kidsAvatar(item.label)).catch(() => undefined);
  }, [lesson]);

  const next = () => {
    if (index === lesson.signs.length - 1) {
      onFinish();
      return;
    }
    setIndex(index + 1);
    setWatched(false);
  };

  const handleSigned = () => {
    if (watched) return;
    setWatched(true);
    if (!learned.has(sign.label)) onLearned(sign.label);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-2">
      <div className="shrink-0 py-1">
        <SignTrack lesson={lesson} index={index} learned={learned} />
      </div>
      <div dir="rtl" className="flex h-[min(7.5rem,17dvh)] shrink-0 items-stretch gap-2 px-1">
        <div key={sign.label} className="min-w-0 flex-1 animate-pop-in">
          <SignCard item={sign} />
        </div>
        <div className="flex shrink-0 flex-col justify-end">
          <Button
            variant={watched ? "default" : "outline"}
            size="icon"
            className={cn("h-16 w-16", watched && "animate-beckon")}
            onClick={next}
            aria-label="الإشارة الجاية"
          >
            <ArrowLeft className="h-8 w-8" strokeWidth={2.6} />
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-1 pb-2">
        <SignAvatar
          key={sign.label}
          sentence={kidsAvatar(sign.label)}
          playKey={0}
          onWord={() => undefined}
          onEnd={handleSigned}
          close
          loop
          startSlow
          caption={false}
          stageClassName="w-[min(30rem,94vw,60dvh)]"
        />
      </div>
    </div>
  );
}

/** A whole lesson learned: a trophy, every sign with its star, and the way on. */
function LessonDone({
  lesson,
  next,
  onNext,
  onLessons,
}: {
  lesson: KidsLesson;
  next: KidsLesson | undefined;
  onNext: () => void;
  onLessons: () => void;
}) {
  const NextIcon = next ? LESSON_LOOK[next.kind].icon : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-4">
      <span className="relative flex h-48 w-48 items-center justify-center">
        <span
          aria-hidden="true"
          style={{ background: "repeating-conic-gradient(var(--sun) 0deg 12deg, transparent 12deg 30deg)" }}
          className="absolute inset-0 animate-spin-slow rounded-full opacity-70 [mask-image:radial-gradient(closest-side,black_55%,transparent)]"
        />
        <span className="relative flex h-32 w-32 animate-star-land items-center justify-center rounded-full border-2 border-foreground bg-sun shadow-[0_5px_0_var(--foreground)]">
          <Trophy aria-hidden="true" className="h-16 w-16 text-foreground" strokeWidth={2} />
        </span>
        <StarBurst count={16} distance={190} />
      </span>
      <div dir="rtl" className="flex max-w-xs flex-wrap items-center justify-center gap-3">
        {lesson.signs.map((sign, i) => (
          <span
            key={sign.label}
            style={{ animationDelay: `${300 + i * 140}ms` }}
            className="relative flex h-16 w-16 animate-pop-in items-center justify-center rounded-2xl border-2 border-foreground bg-card shadow-[0_3px_0_var(--foreground)]"
          >
            <Face item={sign} className="text-4xl" />
            <Star
              aria-hidden="true"
              style={{ animationDelay: `${500 + i * 140}ms` }}
              className="absolute -left-2 -top-2 h-7 w-7 animate-star-land fill-harissa text-foreground"
              strokeWidth={2}
            />
          </span>
        ))}
      </div>
      <div dir="rtl" className="flex items-center gap-5">
        <Button variant="outline" size="icon" className="h-16 w-16" onClick={onLessons} aria-label="ارجع للدروس">
          <LayoutGrid className="h-8 w-8" strokeWidth={2.2} />
        </Button>
        {next && NextIcon && (
          <Button
            size="icon"
            className="h-20 w-20 animate-beckon"
            onClick={onNext}
            aria-label={`الدرس الجاي: ${lessonLabel(next)}`}
          >
            <NextIcon className="h-9 w-9" strokeWidth={2.4} />
          </Button>
        )}
      </div>
      <span role="status" className="sr-only">
        {DONE_LABEL}
      </span>
    </div>
  );
}

/** The theme of the open lesson, or the signing child on the lessons list. */
function HeaderBadge({ lesson }: { lesson: KidsLesson | null }) {
  const look = lesson ? LESSON_LOOK[lesson.kind] : null;
  const Icon = look?.icon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-14 w-14 items-center justify-center rounded-full border-2 border-foreground shadow-[0_3px_0_var(--foreground)]",
        look ? look.tint : "bg-primary"
      )}
    >
      {Icon ? <Icon className="h-7 w-7 text-foreground" strokeWidth={2.2} /> : <SigningChild className="h-11 w-11" />}
    </span>
  );
}

/**
 * Children's lessons (FR-15): the signed alphabet in four short lessons,
 * then the days of the week. Each sign has one screen: its card, and the
 * avatar signing it. Signs only: no voice, and the camera is never opened.
 * A sign watched through earns a star, kept on this device; a lesson with
 * all its stars earns its trophy.
 */
export default function KidsLearn({ onClose }: { onClose: () => void }) {
  const [learned, setLearned] = useState(loadLearned);
  const [touring, setTouring] = useState(() => !tourSeen());
  const [open, setOpen] = useState<KidsLesson | null>(null);
  /** The lesson just finished, while its trophy shows. */
  const [finished, setFinished] = useState<KidsLesson | null>(null);

  const addStar = (label: string) => {
    const next = new Set(learned).add(label);
    setLearned(next);
    saveLearned(next);
  };

  if (touring) {
    return (
      <KidsTour
        onDone={() => {
          markTourSeen();
          setTouring(false);
        }}
      />
    );
  }

  /** Where to go next: the first theme that still has a star to win. */
  const nextLesson = KIDS_LESSONS.find((lesson) => lesson.signs.some((sign) => !learned.has(sign.label)));
  const stars = KIDS_ITEMS.filter((item) => learned.has(item.label)).length;
  const inside = open ?? finished;
  const toLessons = () => {
    setOpen(null);
    setFinished(null);
  };

  return (
    <div className="safe-top safe-x safe-bottom mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden">
      <header dir="rtl" className="flex shrink-0 items-center justify-between gap-2 px-1 py-1">
        <Button
          variant="outline"
          size="icon"
          className="h-12 w-12"
          onClick={inside ? toLessons : onClose}
          aria-label={inside ? "ارجع للدروس" : "ارجع للصفحة الرئيسية"}
        >
          {inside ? (
            <ArrowLeft className="h-6 w-6 -scale-x-100" strokeWidth={2.4} />
          ) : (
            <House className="h-6 w-6" strokeWidth={2.2} />
          )}
        </Button>
        <HeaderBadge lesson={inside} />
        {inside ? (
          <span className="h-12 w-12" />
        ) : (
          <Button
            variant="outline"
            size="icon"
            className="h-12 w-12"
            onClick={() => setTouring(true)}
            aria-label="كيفاش نتعلّم؟"
          >
            <CircleHelp className="h-6 w-6" strokeWidth={2.2} />
          </Button>
        )}
      </header>

      {finished ? (
        <LessonDone
          lesson={finished}
          next={nextLesson}
          onLessons={toLessons}
          onNext={() => {
            setFinished(null);
            if (nextLesson) setOpen(nextLesson);
          }}
        />
      ) : open ? (
        <Lesson
          key={open.id}
          lesson={open}
          start={firstUnlearned(open, learned)}
          learned={learned}
          onLearned={addStar}
          onFinish={() => {
            setOpen(null);
            // The trophy is for a lesson with all its stars; otherwise back to the lessons, where the missing ones show.
            if (open.signs.every((sign) => learned.has(sign.label))) setFinished(open);
          }}
        />
      ) : (
        <div dir="rtl" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 pb-4 pt-2">
          {/* Every star there is to win, filling up as signs are learned. */}
          <div
            role="img"
            aria-label={`${STARS_LABEL} ${stars} / ${KIDS_ITEMS.length}`}
            className="flex shrink-0 animate-fade-in-up items-center gap-3 rounded-full border-2 border-foreground bg-card py-2 pl-4 pr-2 shadow-[0_3px_0_var(--foreground)]"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-sun"
            >
              <Star className="h-6 w-6 fill-harissa text-foreground" strokeWidth={2} />
            </span>
            <span aria-hidden="true" className="relative h-4 flex-1 overflow-hidden rounded-full border-2 border-foreground bg-muted">
              <span
                style={{ width: `${(stars / KIDS_ITEMS.length) * 100}%` }}
                className="absolute inset-y-0 right-0 rounded-full bg-harissa transition-[width] duration-700"
              />
            </span>
            {stars === KIDS_ITEMS.length && (
              <Trophy aria-hidden="true" className="h-7 w-7 animate-star-land text-foreground" strokeWidth={2.2} />
            )}
          </div>

          {KIDS_LESSONS.map((lesson, i) => {
            const { icon: Icon, tint } = LESSON_LOOK[lesson.kind];
            const complete = lesson.signs.every((sign) => learned.has(sign.label));
            const isNext = lesson === nextLesson;
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setOpen(lesson)}
                aria-label={lessonLabel(lesson)}
                style={{ animationDelay: `${(i + 1) * 90}ms` }}
                className={cn(
                  "relative flex min-h-24 flex-1 animate-fade-in-up flex-col items-center justify-center gap-2 rounded-[2rem] border-2 border-foreground p-2 shadow-[0_5px_0_var(--foreground)] transition-[transform,box-shadow] active:translate-y-1 active:shadow-[0_1px_0_var(--foreground)]",
                  tint,
                  isNext && "ring-4 ring-highlight ring-offset-4 ring-offset-background"
                )}
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-foreground bg-card"
                  >
                    <Icon className="h-6 w-6 text-foreground" strokeWidth={2.2} />
                  </span>
                  {lesson.signs.slice(0, 3).map((sign, k) => (
                    <span
                      key={sign.label}
                      style={{ animationDelay: `${k * 260}ms` }}
                      className={cn("inline-block", isNext && "animate-ring-bob")}
                    >
                      <Face item={sign} className="text-4xl" />
                    </span>
                  ))}
                </span>
                <span aria-hidden="true" className="flex gap-1.5">
                  {lesson.signs.map((sign) => (
                    <Star
                      key={sign.label}
                      className={cn(
                        "h-6 w-6 text-foreground transition-colors",
                        learned.has(sign.label) ? "fill-harissa" : "fill-white/60"
                      )}
                      strokeWidth={2}
                    />
                  ))}
                </span>
                {complete && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-2 -top-3 flex h-12 w-12 animate-pop-in items-center justify-center rounded-full border-2 border-foreground bg-sun shadow-[0_3px_0_var(--foreground)]"
                  >
                    <Trophy className="h-6 w-6 text-foreground" strokeWidth={2.2} />
                  </span>
                )}
                {isNext && <TapFinger className="bottom-1 left-4" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
