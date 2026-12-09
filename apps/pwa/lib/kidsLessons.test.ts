import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SIGNS, shapeForSign } from "@souty/vocabulary";
import { avatarUrl, avatarView, kidsAvatar, motionSeconds, type AvatarMotion } from "./avatar";
import { KIDS_DAYS, KIDS_ITEMS, KIDS_LESSONS, KIDS_LETTERS, firstUnlearned, loadLearned, saveLearned, signFor } from "./kidsLessons";

const motionOf = (label: string): AvatarMotion =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../public${avatarUrl(kidsAvatar(label)).split("?")[0]}`, import.meta.url)), "utf8"));

afterEach(() => vi.unstubAllGlobals());

describe("FR-15 children's lessons", () => {
  it("teaches the alphabet and the days of the week, nothing else", () => {
    expect(KIDS_LESSONS.map((lesson) => lesson.id)).toEqual(["letters1", "letters2", "letters3", "letters4", "days"]);
    expect(KIDS_ITEMS).toEqual([...KIDS_LETTERS, ...KIDS_DAYS]);
    for (const item of KIDS_ITEMS) {
      expect(signFor(item.label).category, item.label).toBe(item.kind === "letter" ? "letters" : "days");
    }
  });

  it("teaches every signed letter once, in alphabet order, in short lessons", () => {
    // ظ is not signed in Souty.mp4, so the model does not know it.
    expect(KIDS_LETTERS.map((letter) => letter.word).join("")).toBe("أبتثجحخدذرزسشصضطعغفقكلمنهوي");
    expect(KIDS_LETTERS).toHaveLength(SIGNS.filter((sign) => sign.category === "letters").length);
    for (const lesson of KIDS_LESSONS) expect(lesson.signs.length, lesson.id).toBeLessThanOrEqual(7);
  });

  it("teaches the seven days, Monday first", () => {
    expect(KIDS_DAYS.map((day) => day.word)).toEqual(["الاثنين", "الثلاثاء", "الإربعاء", "الخميس", "الجمعة", "السبت", "الأحد"]);
  });

  it.each(KIDS_ITEMS.map((item) => item.label))("%s has its hand on the card and is signed by the avatar, close up", (label) => {
    expect(shapeForSign(label)).not.toBeNull();
    const motion = motionOf(label);
    const frames = motion.pose.length;
    expect(frames).toBeGreaterThan(motion.fps);
    for (const key of ["R", "L", "face", "head"] as const) expect(motion[key]).toHaveLength(frames);
    expect(motion.words.map((w) => w.label)).toEqual([label]);
    expect(motion.words[0]!.to).toBeLessThanOrEqual(motionSeconds(motion));
    // The signing hand (the one raised highest) stays in the close view the whole time.
    const view = avatarView(motion, 1, true);
    const wrists = [...motion.R, ...motion.L].filter((h) => h !== null).map((h) => [h[0]!, h[1]!] as const);
    const raised = wrists.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(raised[0]).toBeGreaterThan(view.cx - view.width / 2);
    expect(raised[0]).toBeLessThan(view.cx + view.width / 2);
    expect(raised[1]).toBeGreaterThan(view.top);
  });

  it("resumes at the first sign without a star, and replays a finished lesson", () => {
    const lesson = KIDS_LESSONS[0]!;
    expect(firstUnlearned(lesson, new Set([lesson.signs[0]!.label]))).toBe(1);
    expect(firstUnlearned(lesson, new Set(lesson.signs.map((s) => s.label)))).toBe(0);
  });

  it("keeps stars on the device, ignoring bad data and stars of the old lessons", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    });
    saveLearned(new Set(["7arf_ba", "thnin", "bou", "letter:ب"]));
    expect([...loadLearned()].sort()).toEqual(["7arf_ba", "thnin"]);
    for (const bad of ["{", "null", "{}"]) {
      store.set("souty-kids-learned", bad);
      expect(loadLearned().size).toBe(0);
    }
    vi.stubGlobal("localStorage", undefined);
    expect(loadLearned().size).toBe(0);
  });
});
