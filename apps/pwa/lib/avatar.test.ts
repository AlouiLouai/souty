import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGNS } from "@souty/vocabulary";
import {
  avatarUrl,
  avatarView,
  clerkSentence,
  frameAt,
  handLength,
  handPivots,
  kidsAvatar,
  motionSeconds,
  palmFacing,
  placeHand,
  restingArm,
  wordAt,
  wordAvatar,
  AVATAR_VERSION,
  SENTENCE_SIGNS,
  CLOSE_HAND_LENGTH,
  HAND_LENGTH,
  HAND_SCALE,
  handScale,
  type AvatarMotion,
  type AvatarName,
} from "./avatar";
import { heardToSigns } from "./listen";

const publicDir = new URL("../public/", import.meta.url);
const load = (name: AvatarName): AvatarMotion =>
  JSON.parse(readFileSync(new URL(`.${avatarUrl(name).split("?")[0]}`, publicDir), "utf8"));

describe("FR-17 the avatar signs the clerk's sentences", () => {
  it("knows S2 and S4 from what the clerk says", () => {
    expect(clerkSentence(heardToSigns("نعم، جيب مطلب كتابي، نسخة من بطاقة التعريف، شهادة تكوين، عقد كراء"))).toBe("S2");
    expect(clerkSentence(heardToSigns("حضّر الملف وارجعلي"))).toBe("S4");
  });

  it("knows S4 as heard on a phone: without the shadda, its last word cut in two, or its end lost", () => {
    for (const heard of ["حضر الملف وارجع لي", "حضر الملف", "حضر ملف و"]) {
      expect(clerkSentence(heardToSigns(heard)), heard).toBe("S4");
    }
  });

  it("knows S2 when speech recognition misses some of its words", () => {
    expect(clerkSentence(heardToSigns("جيب مطلب كتابي ونسخة"))).toBe("S2");
  });

  it("leaves other sentences to the sign-by-sign player", () => {
    expect(clerkSentence(heardToSigns("نعم"))).toBeNull();
    expect(clerkSentence(heardToSigns("جيب بطاقة التعريف"))).toBeNull();
    expect(clerkSentence(heardToSigns("أنا حجّام عندي بطاقة إعاقة"))).toBeNull();
  });

  it("versions the motion URL, so new motion is a new cache key", () => {
    expect(avatarUrl("S2")).toBe(`/avatar/S2.json?v=${AVATAR_VERSION}`);
  });

  it.each(["S2", "S4"] as const)("%s: every frame is complete and every word is a known sign, in order", (sentence) => {
    const motion = load(sentence);
    const frames = motion.pose.length;
    expect(frames).toBeGreaterThan(motion.fps * 3);
    for (const key of ["R", "L", "face", "head"] as const) expect(motion[key]).toHaveLength(frames);
    for (const row of motion.pose) expect(row).toHaveLength(motion.pose_points.length * 2);
    // a hand is 21 points, or null where it was never seen (it is drawn resting)
    for (const hand of [...motion.R, ...motion.L]) if (hand !== null) expect(hand).toHaveLength(63);
    const labels = new Set(SIGNS.map((s) => s.label));
    let end = 0;
    for (const word of motion.words) {
      expect(labels.has(word.label), word.label).toBe(true);
      expect(word.from).toBeGreaterThanOrEqual(end);
      expect(word.to).toBeGreaterThan(word.from);
      end = word.to;
    }
    expect(end).toBeLessThanOrEqual(motionSeconds(motion));
  });

  it("blends between frames and holds the ends", () => {
    const motion = load("S4");
    const nose = (t: number) => frameAt(motion, t).pose.nose!;
    const a = nose(0);
    const b = nose(1 / motion.fps);
    const half = nose(0.5 / motion.fps);
    expect(half[0]).toBeCloseTo((a[0] + b[0]) / 2);
    expect(nose(-1)).toEqual(a);
    expect(nose(1e6)).toEqual(nose(motionSeconds(motion)));
  });

  it("shows a label of several signs sign by sign: حضّر / الملف / وارجعلي, شهادة / تكوين", () => {
    expect(load("S4").words.map((w) => w.word)).toEqual(["حضّر", "الملف", "وارجعلي"]);
    const s2 = load("S2").words.filter((w) => w.label === "chahada_takwin").map((w) => w.word);
    expect(s2).toEqual(["شهادة", "تكوين"]);
  });

  it("draws every hand the same size, whoever signed and however near the camera", () => {
    for (const sentence of ["S2", "S4"] as const) {
      const motion = load(sentence);
      const { unit } = avatarView(motion, 1);
      for (const side of ["R", "L"] as const) {
        for (const flat of motion[side]) {
          if (!flat) continue;
          const h = Array.from({ length: 21 }, (_, i) => [flat[3 * i]!, flat[3 * i + 1]!, flat[3 * i + 2]!] as [number, number, number]);
          const drawn = placeHand(h, [h[0]![0], h[0]![1]], handScale(h, unit));
          const length = Math.hypot(drawn[9]![0] - drawn[0]![0], drawn[9]![1] - drawn[0]![1], drawn[9]![2] - drawn[0]![2]);
          expect(length / unit, `${sentence} ${side}`).toBeCloseTo(HAND_LENGTH, 2);
        }
      }
    }
  });

  it("has a motion of its own for every sign of the four sentences, for the sign check", () => {
    const known = new Set(SIGNS.map((s) => s.label));
    for (const label of SENTENCE_SIGNS.flat()) {
      expect(known.has(label), label).toBe(true);
      const motion = load(wordAvatar(label));
      expect(motion.words.map((w) => w.label), label).toEqual([label]);
      expect(motion.pose.length, label).toBeGreaterThan(motion.fps);
    }
  });

  it("shows one sign close up: a tighter view than the whole signer, with bigger hands", () => {
    const motion = load(kidsAvatar("7arf_ba"));
    const body = avatarView(motion, 1);
    const close = avatarView(motion, 1, true);
    expect(close.width).toBeLessThan(body.width);
    expect(close.hand).toBe(CLOSE_HAND_LENGTH);
    expect(body.hand).toBe(HAND_LENGTH);
  });

  it("names the word being signed, and none after the last", () => {
    const motion = load("S2");
    expect(wordAt(motion, motionSeconds(motion) + 1)).toBeNull();
    const first = motion.words[0]!;
    expect(wordAt(motion, (first.from + first.to) / 2)?.label).toBe("na3am");
  });

  it("frames the signer: both shoulders and the reach of both hands in view", () => {
    const motion = load("S2");
    const view = avatarView(motion, 1);
    const xs = [...motion.R, ...motion.L].flatMap((hand) => (hand ?? []).filter((_, i) => i % 3 === 0));
    expect(Math.min(...xs)).toBeGreaterThan(view.cx - view.width / 2);
    expect(Math.max(...xs)).toBeLessThan(view.cx + view.width / 2);
  });

  describe("drawing the hands", () => {
    // A flat hand, palm up, fingers towards the viewer: the camera sees it edge on.
    const flat = Array.from({ length: 21 }, (_, i) => [100 + (i % 5) * 10, 500, -i * 4] as [number, number, number]);

    it("tilts a flat hand so that its palm shows, instead of an edge", () => {
      const spread = (h: readonly (readonly number[])[]) => Math.max(...h.map((q) => q[1]!)) - Math.min(...h.map((q) => q[1]!));
      expect(spread(flat)).toBe(0);
      expect(spread(placeHand(flat, [100, 500]))).toBeGreaterThan(20);
    });

    it("enlarges two touching hands around one point, so the touch stays a touch", () => {
      const right = flat.map(([x, y, z]) => [x, y - 15, z] as [number, number, number]);
      const left = flat;
      const pivots = handPivots(right, left);
      expect(pivots.R).toEqual(pivots.L);
      const gap = (a: readonly (readonly number[])[], b: readonly (readonly number[])[]) => a[0]![1]! - b[0]![1]!;
      expect(gap(placeHand(left, pivots.L!), placeHand(right, pivots.R!))).toBeCloseTo(15 * HAND_SCALE * Math.cos((25 * Math.PI) / 180));
    });

    it("enlarges hands far apart each around its own wrist", () => {
      const far = flat.map(([x, y, z]) => [x + 600, y, z] as [number, number, number]);
      expect(handPivots(flat, far)).toEqual({ R: [flat[0]![0], flat[0]![1]], L: [far[0]![0], far[0]![1]] });
    });

    it("rests a hand never tracked at its side, fingers down, its back to the viewer, inside the body's reach", () => {
      for (const side of ["R", "L"] as const) {
        const shoulder: [number, number] = [side === "R" ? 700 : 1050, 330];
        const { hand, wrist } = restingArm(side, shoulder, 350);
        expect(hand).toHaveLength(21);
        expect(hand[12]![1]).toBeGreaterThan(wrist[1]); // fingers below the wrist
        expect(palmFacing(hand, side)).toBe(false);
        expect(Math.abs(wrist[0] - shoulder[0])).toBeLessThan(350 * 0.3);
      }
    });

    it("close up, draws a raised hand big and a hand resting at the belly at the usual size", () => {
      const view = { cx: 0, top: 0, width: 1000, unit: 300, hand: CLOSE_HAND_LENGTH };
      const shoulder: [number, number] = [0, 400];
      const at = (y: number) => flat.map(([x, , z]) => [x, y, z] as [number, number, number]);
      expect(handLength(view, at(300), shoulder)).toBe(CLOSE_HAND_LENGTH);
      expect(handLength(view, at(400 + 300), shoulder)).toBe(HAND_LENGTH);
      expect(handLength({ ...view, hand: HAND_LENGTH }, at(300), shoulder)).toBe(HAND_LENGTH);
    });

    it("knows which way the palm faces, for either hand", () => {
      // Fingers up, index knuckle towards the middle of the body: the palm faces the viewer.
      const hand = (index: number): [number, number, number][] =>
        Array.from({ length: 21 }, (_, i) => (i === 5 ? [index, -30, 0] : i === 17 ? [-index, -30, 0] : [0, 0, 0]));
      expect(palmFacing(hand(10), "R")).toBe(true);
      expect(palmFacing(hand(-10), "R")).toBe(false);
      expect(palmFacing(hand(-10), "L")).toBe(true);
    });
  });
});
