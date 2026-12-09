/**
 * The signing avatar: a drawn character that signs a clerk's sentence (S2
 * and S4), and each letter and day of the
 * children's lessons (`kids/<label>`, from the ministry's signer in Souty.mp4).
 *
 * The signer's body, hands and face were tracked in that video (MediaPipe
 * pose, hand and face landmarkers) and written to `public/avatar/<sentence>.json`: 25 frames a second,
 * every point in thousandths of the picture's height. Here the frames are
 * blended to any time and drawn as a cartoon: big hands with every finger
 * outlined, so the hand shape reads at a glance, and a face that moves its
 * eyebrows and mouth, which carry meaning in sign language too.
 */
import type { HeardWord } from "./listen";

/** Bump when a file in `public/avatar/` changes: the URL is the cache key. */
export const AVATAR_VERSION = 3;
export const AVATAR_DIR = "/avatar";

/** The clerk's sentences the avatar signs. */
export type ClerkSentence = "S2" | "S4";

/**
 * A motion file: a clerk's sentence, `kids/<label>` for one sign of the
 * children's lessons, or `words/<label>` for one sign of the four sentences.
 */
export type AvatarName = ClerkSentence | `kids/${string}` | `words/${string}`;

export const avatarUrl = (name: AvatarName) => `${AVATAR_DIR}/${name}.json?v=${AVATAR_VERSION}`;

/** The motion of one letter or day of the children's lessons. */
export const kidsAvatar = (label: string): AvatarName => `kids/${label}`;

/**
 * Every sign of the four sentences of Souty.mp4, sentence by sentence (S1 to
 * S4), each with its own motion cut from the video: the signs the sign check shows.
 */
export const SENTENCE_SIGNS: readonly (readonly string[])[] = [
  ["3aslema", "ena", "7ajjem", "3andi", "bita9a_i3a9a", "famma", "mousa3da_malia"],
  ["na3am", "jib", "matleb_kitebi", "noskha", "bita9a_ta3rif", "chahada_takwin", "3a9d_kra"],
  ["wa9tech", "narja3lek"],
  ["7adher_milaf_arja3li"],
];

/** The motion of one sign of the four sentences. */
export const wordAvatar = (label: string): AvatarName => `words/${label}`;

export interface AvatarWord {
  readonly label: string;
  readonly word: string;
  /** Seconds from the start of the motion. */
  readonly from: number;
  readonly to: number;
}

export interface AvatarMotion {
  readonly fps: number;
  /** Width / height of the source picture. */
  readonly aspect: number;
  readonly pose_points: readonly string[];
  readonly face_values: readonly string[];
  /** Per frame: x, y of each pose point. */
  readonly pose: readonly (readonly number[])[];
  /** Per frame: x, y, z of the 21 points of the signer's right hand (on the viewer's left). */
  readonly R: readonly (readonly number[] | null)[];
  readonly L: readonly (readonly number[] | null)[];
  /** Per frame: each face value, 0-100. */
  readonly face: readonly (readonly number[])[];
  /** Per frame: head yaw, pitch, roll in degrees. */
  readonly head: readonly (readonly number[])[];
  readonly words: readonly AvatarWord[];
}

/** S2 is recognised from this many of its signs in what was heard. */
const S2_MIN_SIGNS = 3;
const S2_SIGNS: ReadonlySet<string> = new Set([
  "na3am",
  "jib",
  "matleb_kitebi",
  "noskha",
  "bita9a_ta3rif",
  "chahada_takwin",
  "3a9d_kra",
]);
const S4_SIGN = "7adher_milaf_arja3li";
/** "حضّر الملف" with or without "ال", once normalised: S4 even when the rest is lost or comes in the next phrase. */
const S4_START = /(^| )حضر (ال)?ملف( |$)/;

/**
 * Which clerk's sentence the heard words are, if any: S4 ("حضّر الملف
 * وارجعلي") by its one sign, or by "حضّر الملف" alone when the end is lost or
 * comes in the next phrase; S2 (the list of papers) by several of its signs,
 * since speech recognition rarely gets every word of a long sentence.
 */
export function clerkSentence(words: readonly HeardWord[]): ClerkSentence | null {
  const labels = new Set(words.map((w) => w.label).filter((l): l is string => l !== null));
  if (labels.has(S4_SIGN)) return "S4";
  if (S4_START.test(words.map((w) => w.text).join(" "))) return "S4";
  let s2 = 0;
  for (const label of labels) if (S2_SIGNS.has(label)) s2++;
  return s2 >= S2_MIN_SIGNS ? "S2" : null;
}

export const motionSeconds = (motion: AvatarMotion) => motion.pose.length / motion.fps;

/** The word being signed at `t` seconds, or null between words. */
export function wordAt(motion: AvatarMotion, t: number): AvatarWord | null {
  return motion.words.find((w) => t >= w.from - 0.1 && t <= w.to + 0.2) ?? null;
}

export interface AvatarFrame {
  /** Pose points by name, as [x, y]. */
  readonly pose: Readonly<Record<string, readonly [number, number]>>;
  readonly R: readonly (readonly [number, number, number])[] | null;
  readonly L: readonly (readonly [number, number, number])[] | null;
  /** Face values by name, 0-1. */
  readonly face: Readonly<Record<string, number>>;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
}

function mix(a: readonly number[], b: readonly number[], k: number): number[] {
  return a.map((v, i) => v + ((b[i] ?? v) - v) * k);
}

function points3(flat: readonly number[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i + 2 < flat.length; i += 3) out.push([flat[i]!, flat[i + 1]!, flat[i + 2]!]);
  return out;
}

/** The motion at `t` seconds, blended between the two nearest frames. */
export function frameAt(motion: AvatarMotion, t: number): AvatarFrame {
  const last = motion.pose.length - 1;
  const f = Math.min(Math.max(t * motion.fps, 0), last);
  const i = Math.floor(f);
  const j = Math.min(i + 1, last);
  const k = f - i;
  const blend = <T extends readonly number[] | null>(rows: readonly T[]): number[] | null => {
    const a = rows[i];
    const b = rows[j];
    if (!a) return b ? [...b] : null;
    return mix(a, b ?? a, k);
  };
  const pose = blend(motion.pose)!;
  const face = blend(motion.face)!;
  const head = blend(motion.head)!;
  const R = blend(motion.R);
  const L = blend(motion.L);
  return {
    pose: Object.fromEntries(motion.pose_points.map((name, p) => [name, [pose[2 * p]!, pose[2 * p + 1]!] as const])),
    R: R && points3(R),
    L: L && points3(L),
    face: Object.fromEntries(motion.face_values.map((name, v) => [name, (face[v] ?? 0) / 100])),
    yaw: head[0] ?? 0,
    pitch: head[1] ?? 0,
    roll: head[2] ?? 0,
  };
}

/** Where the picture is looked at: centred on the shoulders of the first frame, head to hips. */
export interface AvatarView {
  readonly cx: number;
  readonly top: number;
  /** Source units shown across the canvas's width. */
  readonly width: number;
  /** Shoulder width, the unit every body part is sized by. */
  readonly unit: number;
  /** How long the hands are drawn, in shoulder widths. */
  readonly hand: number;
}

/** In the close view, hands drawn this long: a hand shape (a letter) is the whole sign. */
export const CLOSE_HAND_LENGTH = 0.5;

/**
 * Where the canvas looks. The whole signer, head to hips, for a sentence; or,
 * `close`, only the head and everywhere the hands go, for one hand shape.
 */
export function avatarView(motion: AvatarMotion, canvasAspect: number, close = false): AvatarView {
  const { pose } = frameAt(motion, 0);
  const [lx, ly] = pose.shoulder_l!;
  const [rx, ry] = pose.shoulder_r!;
  const unit = Math.hypot(lx - rx, ly - ry);
  const nose = pose.nose!;
  // The hands reach about 1.5 shoulder widths to each side of the middle, drawn bigger; head to hips is about 2.2.
  const top = nose[1] - unit * 0.75;
  const height = (Math.max(pose.hip_l![1], pose.hip_r![1]) - top) * 0.85;
  const width = Math.max(unit * 3.4, height * canvasAspect);
  if (!close) return { cx: (lx + rx) / 2, top, width, unit, hand: HAND_LENGTH };

  // The head, and every place a tracked hand reaches (its wrist and the hand drawn around it).
  const reach = unit * CLOSE_HAND_LENGTH * 1.6;
  let [x0, x1, y0, y1] = [nose[0] - unit * 0.55, nose[0] + unit * 0.55, top, nose[1] + unit * 0.8];
  for (const rows of [motion.R, motion.L]) {
    for (const flat of rows) {
      if (!flat) continue;
      const [x, y] = [flat[0]!, flat[1]!];
      x0 = Math.min(x0, x - reach);
      x1 = Math.max(x1, x + reach);
      y0 = Math.min(y0, y - reach);
      y1 = Math.max(y1, y + reach * 0.6);
    }
  }
  // No lower than the chest: a hand resting at the belly is not the sign.
  y1 = Math.min(y1, nose[1] + unit * 1.6);
  const closeWidth = Math.max(x1 - x0, (y1 - y0) * canvasAspect) * 1.05;
  return { cx: (x0 + x1) / 2, top: (y0 + y1) / 2 - closeWidth / canvasAspect / 2, width: closeWidth, unit, hand: CLOSE_HAND_LENGTH };
}

/**
 * The brand character:
 * a Tunisian woman in a plum hijab, a mint top, a dark jacket with the flag
 * on its lapel. The jacket is lightened from the reference's black on
 * purpose: the outline is plum, nearly black, and on a black jacket an arm
 * signing in front of the chest would vanish into the body.
 */
export const AVATAR_COLORS = {
  background: "#FFFFFF",
  outline: "#2A1846",
  skin: "#F3C19B",
  /** The inside of the hand, lighter than its back, so which way a hand faces reads at once. */
  palm: "#FFE0C9",
  /** The hand behind, a shade darker, so two hands that overlap stay two. */
  skinBehind: "#DEA77F",
  palmBehind: "#EFC6A6",
  skinShade: "#D9966C",
  blush: "rgba(246, 147, 126, 0.35)",
  hijab: "#4A2B6B",
  hijabLight: "#5A3580",
  top: "#22BFA0",
  jacket: "#3B3557",
  lapel: "#4A4468",
  flag: "#E70013",
  mouth: "#B3303E",
  white: "#FFFFFF",
} as const;

type Ctx = CanvasRenderingContext2D;
type P = readonly [number, number];

/** Finger chains of the 21 hand points, thumb first. */
const FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
const PALM = [0, 1, 5, 9, 13, 17] as const;

function line(ctx: Ctx, points: readonly P[], width: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** A thick limb or finger: an outline stroke, then the fill on top. */
function limb(ctx: Ctx, points: readonly P[], width: number, color: string, outline: number) {
  line(ctx, points, width + 2 * outline, AVATAR_COLORS.outline);
  line(ctx, points, width, color);
}

function shape(ctx: Ctx, points: readonly P[], fill: string, outline: number) {
  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineWidth = 2 * outline;
  ctx.strokeStyle = AVATAR_COLORS.outline;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Hands are drawn this much bigger than the signer's, when not sized by `handScale`. */
export const HAND_SCALE = 1.45;
/**
 * How long a hand is drawn, wrist to middle knuckle, in shoulder widths: a
 * hand about 1.4 times a real one, so the hand shape reads first. Every
 * signer's hands are drawn this size, whether near the camera or far, and
 * both hands alike (the tracker gives one hand a bigger size than the other).
 */
export const HAND_LENGTH = 0.35;

/**
 * How long to draw a hand: the view's length while it signs, back to the
 * usual length as it goes down to rest at the belly, so the resting hand
 * does not draw the eye from the one that signs.
 */
export function handLength(view: AvatarView, hand: Hand3, shoulder: P): number {
  if (view.hand <= HAND_LENGTH) return view.hand;
  const low = Math.min(1, Math.max(0, (hand[0]![1] - shoulder[1] - view.unit * 0.5) / (view.unit * 0.4)));
  return view.hand + (HAND_LENGTH - view.hand) * low;
}

/** The scale that draws `hand` `length` shoulder widths long on a body `unit` wide. */
export function handScale(hand: Hand3, unit: number, length = HAND_LENGTH): number {
  return Math.min(3.5, Math.max(0.4, (length * unit) / Math.max(handSize(hand), 1e-6)));
}
/** The head too, a little, for the eyebrows and mouth. */
const HEAD_SCALE = 1.2;
/**
 * Hands are seen from a little above. The camera sees a flat hand, palm up,
 * edge on, as a line; from above it shows its palm, as a person in front of
 * the signer sees it.
 */
const HAND_TILT = (25 * Math.PI) / 180;

type Hand3 = readonly (readonly [number, number, number])[];
type Placed = [number, number, number][];

/** The hand as drawn: enlarged around `pivot` and tilted. Depth is from the wrist (the tracker's own). */
export function placeHand(hand: Hand3, pivot: P, scale = HAND_SCALE): Placed {
  const cos = Math.cos(HAND_TILT);
  const sin = Math.sin(HAND_TILT);
  return hand.map(([x, y, z]) => {
    const dy = y - pivot[1];
    return [pivot[0] + (x - pivot[0]) * scale, pivot[1] + (dy * cos - z * sin) * scale, (z * cos + dy * sin) * scale];
  });
}

const handCenter = (hand: Hand3): P => [
  hand.reduce((sum, q) => sum + q[0], 0) / hand.length,
  hand.reduce((sum, q) => sum + q[1], 0) / hand.length,
];
const handSize = (hand: Hand3) => Math.hypot(hand[9]![0] - hand[0]![0], hand[9]![1] - hand[0]![1], hand[9]![2] - hand[0]![2]);

/**
 * Where each hand is enlarged from. Apart, each hand grows around its own
 * wrist. Close or touching, both grow around the point between them, so
 * that a finger on the other palm stays on it: that touch is the sign.
 */
export function handPivots(R: Hand3 | null, L: Hand3 | null): { R: P | null; L: P | null } {
  const wrist = (h: Hand3): P => [h[0]![0], h[0]![1]];
  if (!R || !L) return { R: R && wrist(R), L: L && wrist(L) };
  let gap = Infinity;
  for (const a of R) for (const b of L) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1]));
  const size = (handSize(R) + handSize(L)) / 2;
  const shared = Math.min(1, Math.max(0, (1.2 * size - gap) / (0.8 * size)));
  const [cr, cl] = [handCenter(R), handCenter(L)];
  const mid: P = [(cr[0] + cl[0]) / 2, (cr[1] + cl[1]) / 2];
  return { R: mixP(wrist(R), mid, shared), L: mixP(wrist(L), mid, shared) };
}

/** True when the inside of the hand faces the viewer. `side` "R" is the signer's right hand. */
export function palmFacing(hand: Hand3, side: "R" | "L"): boolean {
  const [w, a, b] = [hand[0]!, hand[5]!, hand[17]!];
  const u = [a[0] - w[0], a[1] - w[1], a[2] - w[2]];
  const v = [b[0] - w[0], b[1] - w[1], b[2] - w[2]];
  const nz = u[0]! * v[1]! - u[1]! * v[0]!;
  return side === "R" ? nz < 0 : nz > 0;
}

function drawHand(ctx: Ctx, hand: Placed, side: "R" | "L", behind: boolean, outline: number) {
  const at = (i: number): P => [hand[i]![0], hand[i]![1]];
  // From the hand's real size, not its picture: a hand seen edge on keeps fingers as thick.
  const fingerWidth = Math.max(handSize(hand), 1) * 0.25;
  const palmSide = palmFacing(hand, side);
  const skin = behind
    ? palmSide ? AVATAR_COLORS.palmBehind : AVATAR_COLORS.skinBehind
    : palmSide ? AVATAR_COLORS.palm : AVATAR_COLORS.skin;
  // The palm, rounded by a stroke as wide as a finger.
  const palm = PALM.map(at);
  line(ctx, [...palm, palm[0]!], fingerWidth + 2 * outline, AVATAR_COLORS.outline);
  shape(ctx, palm, skin, 0);
  line(ctx, [...palm, palm[0]!], fingerWidth, skin);
  // Fingers from the farthest to the nearest, each outlined: a bent finger stays readable over the others.
  const depth = (chain: readonly number[]) => chain.reduce((sum, i) => sum + hand[i]![2], 0);
  const order = [...FINGERS].sort((a, b) => depth(b) - depth(a));
  for (const chain of order) {
    limb(ctx, chain.map(at), fingerWidth, skin, outline);
  }
}

function drawFace(ctx: Ctx, frame: AvatarFrame, head: P, hw: number, outline: number) {
  const f = frame.face;
  const v = (name: string) => f[name] ?? 0;
  const ink = AVATAR_COLORS.outline;
  // Turning the head moves the face across it.
  const shift = Math.max(-0.16, Math.min(0.16, Math.sin((frame.yaw * Math.PI) / 180))) * hw;
  const lift = Math.max(-0.1, Math.min(0.1, Math.sin((frame.pitch * Math.PI) / 180))) * hw;
  const cx = head[0] + shift;
  const eyeY = head[1] - hw * 0.02 + lift;
  for (const side of [-1, 1] as const) {
    // side -1 is the viewer's left: the signer's right.
    const blink = side < 0 ? v("eyeBlinkRight") : v("eyeBlinkLeft");
    const squint = side < 0 ? v("eyeSquintRight") : v("eyeSquintLeft");
    const ex = cx + side * hw * 0.2;
    const open = Math.max(0.12, 1 - Math.max(0, blink - 0.35) * 1.6 - squint * 0.35);
    // Dark eyes with a spark of light, as on the brand character; closed, a line.
    if (open > 0.3) {
      ctx.beginPath();
      ctx.ellipse(ex + shift * 0.1, eyeY, hw * 0.08, hw * 0.092 * open, 0, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + shift * 0.1 + hw * 0.03, eyeY - hw * 0.032 * open, hw * 0.026, 0, Math.PI * 2);
      ctx.fillStyle = AVATAR_COLORS.white;
      ctx.fill();
    } else {
      line(ctx, [[ex - hw * 0.08, eyeY], [ex, eyeY + hw * 0.025], [ex + hw * 0.08, eyeY]], outline * 1.6, ink);
    }
    // A touch of colour on the cheek.
    ctx.beginPath();
    ctx.ellipse(ex + side * hw * 0.04, eyeY + hw * 0.2, hw * 0.08, hw * 0.045, 0, 0, Math.PI * 2);
    ctx.fillStyle = AVATAR_COLORS.blush;
    ctx.fill();
    // Eyebrows: up for a question or surprise, down and in for a frown.
    const outer = side < 0 ? v("browOuterUpRight") : v("browOuterUpLeft");
    const down = side < 0 ? v("browDownRight") : v("browDownLeft");
    const inner = v("browInnerUp");
    const base = eyeY - hw * 0.2;
    const innerY = base - (inner * 0.16 - down * 0.08) * hw;
    const outerY = base - (outer * 0.12 + inner * 0.04 - down * 0.03) * hw;
    line(ctx, [[ex - side * hw * 0.11, innerY], [ex + side * hw * 0.12, outerY]], hw * 0.06, ink);
  }
  // Nose.
  line(ctx, [[cx, eyeY + hw * 0.08], [cx - hw * 0.03, eyeY + hw * 0.24], [cx + hw * 0.03, eyeY + hw * 0.25]], outline * 1.2, AVATAR_COLORS.skinShade);
  // Mouth: open with the jaw, wide with a smile or stretch, small and round with a pucker.
  const mouthY = eyeY + hw * 0.43;
  const pucker = Math.max(v("mouthPucker"), v("mouthFunnel"));
  const smile = (v("mouthSmileLeft") + v("mouthSmileRight")) / 2;
  const stretch = (v("mouthStretchLeft") + v("mouthStretchRight")) / 2;
  const press = (v("mouthPressLeft") + v("mouthPressRight")) / 2;
  const halfWidth = hw * (0.17 + smile * 0.06 + stretch * 0.05 - pucker * 0.08);
  const open = hw * Math.max(0, v("jawOpen") * 0.28 + pucker * 0.06 - press * 0.05);
  // A gentle smile at rest, as on the brand character.
  const curve = hw * (smile * 0.08 + 0.025);
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, mouthY);
  ctx.quadraticCurveTo(cx, mouthY + curve - open * 0.3, cx + halfWidth, mouthY);
  ctx.quadraticCurveTo(cx, mouthY + curve + open * 1.6, cx - halfWidth, mouthY);
  ctx.closePath();
  ctx.fillStyle = open > hw * 0.02 ? AVATAR_COLORS.mouth : ink;
  ctx.fill();
  ctx.lineWidth = outline * 1.2;
  ctx.strokeStyle = ink;
  ctx.lineJoin = "round";
  ctx.stroke();
}

/**
 * Draws the avatar at one moment on a canvas of `width` x `height` pixels.
 * The picture is not mirrored: the signer's right hand is on the viewer's
 * left, as when facing a person who signs.
 */
export function drawAvatar(ctx: Ctx, frame: AvatarFrame, view: AvatarView, width: number, height: number) {
  const scale = width / view.width;
  ctx.save();
  ctx.fillStyle = AVATAR_COLORS.background;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2 - view.cx * scale, -view.top * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const u = view.unit;
  const outline = u * 0.018;
  const p = frame.pose;
  const sl = p.shoulder_l!;
  const sr = p.shoulder_r!;
  const hl = p.hip_l!;
  const hr = p.hip_r!;
  const nose = p.nose!;
  const earL = p.ear_l!;
  const earR = p.ear_r!;
  const mid: P = [(sl[0] + sr[0]) / 2, (sl[1] + sr[1]) / 2];

  // Torso: the jacket, from the shoulders down past the bottom of the canvas.
  const below = view.top + (view.width * height) / width + u;
  const hipMid: P = [(hl[0] + hr[0]) / 2, (hl[1] + hr[1]) / 2];
  const sideL: P = [hipMid[0] + (hl[0] - hipMid[0]) * 1.15, below];
  const sideR: P = [hipMid[0] + (hr[0] - hipMid[0]) * 1.15, below];
  shape(ctx, [sr, [sr[0] - u * 0.06, sr[1] + u * 0.35], sideR, sideL, [sl[0] + u * 0.06, sl[1] + u * 0.35], sl], AVATAR_COLORS.jacket, outline);
  line(ctx, [sr, sl], u * 0.22, AVATAR_COLORS.jacket);

  // The mint top, seen between the open fronts of the jacket.
  const down: P = [hipMid[0] - mid[0], hipMid[1] - mid[1]];
  const along = (k: number, across: number): P => [mid[0] + down[0] * k + across * u, mid[1] + down[1] * k];
  const bottom = (below - mid[1]) / Math.max(down[1], 1e-6);
  shape(ctx, [along(0, -0.2), along(0, 0.2), along(bottom, 0.15), along(bottom, -0.15)], AVATAR_COLORS.top, outline);
  // Lapels: from the collar to where the jacket closes, a lighter fold over each front.
  for (const side of [-1, 1] as const) {
    const shoulder = side < 0 ? sr : sl;
    const collar: P = mixP(mid, shoulder, 0.45);
    shape(ctx, [along(0, side * 0.19), collar, [collar[0] + side * u * 0.1, collar[1] + u * 0.32], along(0.55, side * 0.09)], AVATAR_COLORS.lapel, outline);
    // The jacket's front below the lapel, closing over the edge of the top.
    shape(ctx, [along(0.55, side * 0.17), along(0.55, side * 0.09), along(bottom, side * 0.09), along(bottom, side * 0.17)], AVATAR_COLORS.jacket, 0);
    line(ctx, [along(0.55, side * 0.09), along(bottom, side * 0.09)], outline * 2, AVATAR_COLORS.outline);
  }
  // The flag on the lapel over the signer's heart (the viewer's right), never near the face.
  const pin: P = [mixP(mid, sl, 0.55)[0] - u * 0.02, mid[1] + u * 0.42];
  drawFlag(ctx, pin, u * 0.15, outline);

  // Head: centred between the ears, a little above them; tilted with the head.
  const hw = Math.max(dist(earL, earR) * 1.25, u * 0.5) * HEAD_SCALE;
  const head: P = [(earL[0] + earR[0]) / 2 * 0.7 + nose[0] * 0.3, (earL[1] + earR[1]) / 2 - hw * 0.08];
  // The hijab wrapped under the chin and over the top of the chest, hiding the neck.
  const chin: P = [head[0], head[1] + hw * 0.62];
  ctx.beginPath();
  ctx.moveTo(head[0] - hw * 0.45, head[1] + hw * 0.2);
  ctx.quadraticCurveTo(mid[0] - u * 0.34, mid[1] - u * 0.02, mid[0] - u * 0.26, mid[1] + u * 0.14);
  ctx.quadraticCurveTo(mid[0], mid[1] + u * 0.36, mid[0] + u * 0.26, mid[1] + u * 0.14);
  ctx.quadraticCurveTo(mid[0] + u * 0.34, mid[1] - u * 0.02, head[0] + hw * 0.45, head[1] + hw * 0.2);
  ctx.quadraticCurveTo(chin[0], chin[1] + hw * 0.5, head[0] - hw * 0.45, head[1] + hw * 0.2);
  ctx.closePath();
  ctx.fillStyle = AVATAR_COLORS.hijab;
  ctx.fill();
  ctx.lineWidth = 2 * outline;
  ctx.strokeStyle = AVATAR_COLORS.outline;
  ctx.stroke();
  // A fold where the scarf wraps under the chin.
  ctx.beginPath();
  ctx.moveTo(mid[0] - u * 0.2, mid[1] + u * 0.06);
  ctx.quadraticCurveTo(mid[0], mid[1] + u * 0.2, mid[0] + u * 0.2, mid[1] + u * 0.06);
  ctx.lineWidth = outline * 1.4;
  ctx.stroke();

  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate((-frame.roll * Math.PI) / 180);
  ctx.translate(-head[0], -head[1]);
  // The hijab around the face: the brand character's shape, in head widths.
  ctx.beginPath();
  ctx.moveTo(head[0], head[1] - hw * 0.86);
  ctx.bezierCurveTo(head[0] - hw * 0.5, head[1] - hw * 0.86, head[0] - hw * 0.76, head[1] - hw * 0.6, head[0] - hw * 0.74, head[1] - hw * 0.05);
  ctx.bezierCurveTo(head[0] - hw * 0.73, head[1] + hw * 0.35, head[0] - hw * 0.6, head[1] + hw * 0.7, head[0] - hw * 0.3, head[1] + hw * 0.86);
  ctx.lineTo(head[0] + hw * 0.3, head[1] + hw * 0.86);
  ctx.bezierCurveTo(head[0] + hw * 0.6, head[1] + hw * 0.7, head[0] + hw * 0.73, head[1] + hw * 0.35, head[0] + hw * 0.74, head[1] - hw * 0.05);
  ctx.bezierCurveTo(head[0] + hw * 0.76, head[1] - hw * 0.6, head[0] + hw * 0.5, head[1] - hw * 0.86, head[0], head[1] - hw * 0.86);
  ctx.closePath();
  ctx.fillStyle = AVATAR_COLORS.hijab;
  ctx.fill();
  ctx.lineWidth = 2 * outline;
  ctx.strokeStyle = AVATAR_COLORS.outline;
  ctx.stroke();
  // Light on the crown of the scarf.
  ctx.beginPath();
  ctx.ellipse(head[0], head[1] - hw * 0.5, hw * 0.6, hw * 0.3, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(head[0], head[1] - hw * 0.64, head[0] - hw * 0.57, head[1] - hw * 0.59);
  ctx.fillStyle = AVATAR_COLORS.hijabLight;
  ctx.fill();
  // The face, framed by the scarf.
  ctx.beginPath();
  ctx.ellipse(head[0], head[1], hw * 0.5, hw * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = AVATAR_COLORS.skin;
  ctx.fill();
  ctx.lineWidth = 2 * outline;
  ctx.strokeStyle = AVATAR_COLORS.outline;
  ctx.stroke();
  // The scarf's edge across the forehead.
  ctx.beginPath();
  ctx.ellipse(head[0], head[1] - hw * 0.4, hw * 0.47, hw * 0.28, 0, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(head[0], head[1] - hw * 0.58, head[0] - hw * 0.47, head[1] - hw * 0.4);
  ctx.fillStyle = AVATAR_COLORS.hijab;
  ctx.fill();
  ctx.stroke();
  drawFace(ctx, frame, head, hw, outline);
  ctx.restore();

  // Arms and hands. The lower hand first: in these signs the hand above acts on the one below
  // (writes on the palm, holds above it) and is in front of it.
  const pivots = handPivots(frame.R, frame.L);
  const arm = (side: "R" | "L", shoulder: P, elbow: P, wrist: P, hand: Hand3 | null, pivot: P | null) => {
    if (hand) return { side, shoulder, elbow, wrist, hand: placeHand(hand, pivot!, handScale(hand, u, handLength(view, hand, shoulder))) };
    // A hand never seen (resting out of the picture during a one-hand sign) rests at the side, still shown.
    const rest = restingArm(side, shoulder, u);
    return { side, shoulder, elbow: rest.elbow, wrist: rest.wrist, hand: placeHand(rest.hand, rest.wrist, handScale(rest.hand, u)) };
  };
  const arms = [
    arm("R", sr, p.elbow_r!, p.wrist_r!, frame.R, pivots.R),
    arm("L", sl, p.elbow_l!, p.wrist_l!, frame.L, pivots.L),
  ];
  const lowness = (hand: Placed) => handCenter(hand)[1];
  arms.sort((a, b) => lowness(b.hand) - lowness(a.hand));
  for (const [i, arm] of arms.entries()) {
    const wrist: P = [arm.hand[0]![0], arm.hand[0]![1]];
    limb(ctx, [arm.shoulder, arm.elbow], u * 0.25, AVATAR_COLORS.jacket, outline);
    limb(ctx, [arm.elbow, wrist], u * 0.21, AVATAR_COLORS.jacket, outline);
    // The mint cuff of the top under the sleeve, so the hand starts at a clear edge.
    limb(ctx, [mixP(arm.elbow, wrist, 0.86), mixP(arm.elbow, wrist, 0.93)], u * 0.17, AVATAR_COLORS.top, outline);
    drawHand(ctx, arm.hand, arm.side, i === 0, outline);
  }
  ctx.restore();
}

/** The Tunisian flag pin: red, a white disc, a red crescent and star (here a dot, at this size). */
function drawFlag(ctx: Ctx, at: P, w: number, outline: number) {
  const h = w * 0.68;
  ctx.beginPath();
  ctx.rect(at[0] - w / 2, at[1] - h / 2, w, h);
  ctx.fillStyle = AVATAR_COLORS.flag;
  ctx.fill();
  ctx.lineWidth = outline * 1.4;
  ctx.strokeStyle = AVATAR_COLORS.outline;
  ctx.stroke();
  const r = h * 0.35;
  const disc = (x: number, radius: number, fill: string) => {
    ctx.beginPath();
    ctx.arc(at[0] + x, at[1], radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  disc(0, r, AVATAR_COLORS.white);
  disc(r * 0.3, r * 0.77, AVATAR_COLORS.flag);
  disc(-r * 0.2, r * 0.42, AVATAR_COLORS.white);
}

/**
 * A relaxed hand hanging in front of the body, fingers down, its back to the
 * viewer, thumb towards the middle: the signer's right hand, wrist at 0, in
 * hand lengths (wrist to middle knuckle = 1). The left hand is its mirror.
 */
const RESTING_HAND: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [0.3, 0.25, -0.05], [0.5, 0.55, -0.08], [0.6, 0.85, -0.08], [0.6, 1.1, -0.06],
  [0.28, 0.95, 0], [0.3, 1.35, 0.04], [0.3, 1.65, 0.1], [0.28, 1.9, 0.15],
  [0.08, 1, 0], [0.08, 1.45, 0.04], [0.08, 1.78, 0.1], [0.06, 2.05, 0.15],
  [-0.12, 0.95, 0], [-0.13, 1.35, 0.04], [-0.13, 1.65, 0.1], [-0.12, 1.9, 0.15],
  [-0.3, 0.85, 0], [-0.32, 1.15, 0.04], [-0.32, 1.4, 0.1], [-0.3, 1.6, 0.14],
];

/** Where an arm with no tracked hand rests, and its hand: sized from the body (wrist to knuckles, a fifth of the shoulders). */
export function restingArm(side: "R" | "L", shoulder: P, unit: number) {
  const handLength = unit * 0.2;
  // The signer's right shoulder is on the viewer's left: the middle of the body is to its right.
  const inward = side === "R" ? 1 : -1;
  const elbow: P = [shoulder[0] - inward * unit * 0.08, shoulder[1] + unit * 0.6];
  const wrist: P = [shoulder[0] + inward * unit * 0.12, shoulder[1] + unit * 0.95];
  const hand = RESTING_HAND.map(([x, y, z]) => [wrist[0] + inward * x * handLength, wrist[1] + y * handLength, z * handLength] as const);
  return { elbow, wrist, hand };
}

const mixP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
