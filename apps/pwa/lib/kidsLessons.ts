/**
 * The children's lessons (FR-15): the signed alphabet and the days of the
 * week, nothing else.
 *
 * A lesson shows signs only: no voice, and the camera is never opened. The
 * card shows one letter (or one day) with its hand shape, and the avatar
 * under it signs it close up, again and again, with the motion of the
 * ministry's signer (public/avatar/kids/<label>.json). A sign watched through
 * earns a star.
 *
 * The letters are the 27 signed in Souty.mp4 (ظ is not in the video), learned
 * from one signer; the days are the seven of the Tunisian Sign Language
 * Dataset. One screen per sign is our own design, not a validated teaching
 * method.
 */
import { SIGNS, type Sign } from "@souty/vocabulary";

export type KidsLessonId = "letters1" | "letters2" | "letters3" | "letters4" | "days";

/** One thing to learn: the model label of its sign and what is written on the card. */
export interface KidsSign {
  readonly label: string;
  /** The written letter, or the day's name. */
  readonly word: string;
  readonly kind: "letter" | "day";
}

export interface KidsLesson {
  readonly id: KidsLessonId;
  readonly kind: KidsSign["kind"];
  readonly signs: readonly KidsSign[];
}

export function signFor(label: string): Sign {
  const sign = SIGNS.find((entry) => entry.label === label);
  if (!sign) throw new Error(`No sign "${label}" in the vocabulary`);
  return sign;
}

/** The signed letters, in alphabet order (the vocabulary lists them so). */
export const KIDS_LETTERS: readonly KidsSign[] = SIGNS.filter((sign) => sign.category === "letters").map((sign) => ({
  label: sign.label,
  word: sign.word,
  kind: "letter",
}));

/** Monday first, as the week goes in Tunisia. */
const WEEK = ["thnin", "thleth", "erb3a", "5mis", "jom3a", "sebt", "a7ad"] as const;

export const KIDS_DAYS: readonly KidsSign[] = WEEK.map((label) => ({ label, word: signFor(label).word, kind: "day" }));

const LETTERS_PER_LESSON = 7;

/** The alphabet in four short lessons, then the week. */
export const KIDS_LESSONS: readonly KidsLesson[] = [
  ...(["letters1", "letters2", "letters3", "letters4"] as const).map(
    (id, i): KidsLesson => ({
      id,
      kind: "letter",
      signs: KIDS_LETTERS.slice(i * LETTERS_PER_LESSON, (i + 1) * LETTERS_PER_LESSON),
    })
  ),
  { id: "days", kind: "day", signs: KIDS_DAYS },
];

/** Everything that earns a star. */
export const KIDS_ITEMS: readonly KidsSign[] = KIDS_LESSONS.flatMap((lesson) => lesson.signs);

/** Where to start a lesson: its first sign without a star, or the beginning when all have one. */
export function firstUnlearned(lesson: KidsLesson, learned: ReadonlySet<string>): number {
  return Math.max(
    0,
    lesson.signs.findIndex((sign) => !learned.has(sign.label))
  );
}

const STORAGE_KEY = "souty-kids-learned";

/** Stars live on this device only. */
export function loadLearned(): ReadonlySet<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(saved)) return new Set();
    return new Set(KIDS_ITEMS.map((item) => item.label).filter((label) => saved.includes(label)));
  } catch {
    return new Set();
  }
}

export function saveLearned(learned: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...learned]));
  } catch {
    // Storage blocked or full: the stars last until the lessons close.
  }
}

/** A new key with the avatar lessons: a child who saw the old camera tour is shown the new one. */
const TOUR_KEY = "souty-kids-tour-avatar";

/** Whether this device has already been shown how the lessons work. */
export function tourSeen(): boolean {
  try {
    return localStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return false;
  }
}

export function markTourSeen(): void {
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    // Storage blocked: the tour is shown again next time.
  }
}
