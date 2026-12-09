/**
 * Geometry of the cartoon hand that draws signs in the PWA (sign guide).
 *
 * A hand is 21 landmarks laid out like MediaPipe's (wrist, then four points
 * per finger, thumb first), which is what the real app tracks. Shapes come
 * from three places:
 *
 * - The days of the week use real hands from the Tunisian Sign Language
 *   Dataset (`TUNSL_HANDSHAPES`).
 * - The signed letters use the signer's hand in Souty.mp4
 *   (`MAS_LETTER_HANDSHAPES`).
 * - The resting hand is built from a small finger-curl model.
 *
 * Everything here is pure math: no DOM, no canvas, no timers.
 */
import { HAND_LANDMARK_COUNT, TUNSL_HANDSHAPES } from "./handshapes";
import { MAS_LETTER_HANDSHAPES } from "./masHandshapes";

export type Vec3 = readonly [x: number, y: number, z: number];

/**
 * 21 landmarks in hand units: x to the right, y up, z towards the viewer,
 * centred on the middle of the hand, with a palm about one unit long.
 */
export type HandShape = readonly Vec3[];

/** Landmark indices, MediaPipe order. */
export const PALM_OUTLINE: readonly number[] = [0, 1, 5, 9, 13, 17];
export const FINGER_CHAINS: readonly (readonly number[])[] = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

/** Furthest a landmark may sit from the centre, so every shape fits its frame. */
const MAX_REACH = 1.25;

function at(shape: HandShape, index: number): Vec3 {
  return shape[index] ?? [0, 0, 0];
}

/**
 * Brings any 21 landmarks into hand units: centred on their bounding box,
 * scaled to a palm one unit long, then shrunk if a long reach (a pointing
 * finger, a spread hand) would leave the frame.
 */
function fitShape(points: readonly Vec3[]): HandShape {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const span = (from: number, to: number) => Math.hypot(at(points, to)[0] - at(points, from)[0], at(points, to)[1] - at(points, from)[1]);
  // A palm seen edge-on looks short; its width across the knuckles does not, so take the larger.
  const palm = Math.max(span(0, 9), span(5, 17) * 1.25, 1e-6);
  const centred = points.map(([x, y, z]): Vec3 => [(x - centerX) / palm, (y - centerY) / palm, z / palm]);
  const reach = Math.max(...centred.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));
  const shrink = reach > MAX_REACH ? MAX_REACH / reach : 1;
  return centred.map(([x, y, z]): Vec3 => [x * shrink, y * shrink, z * shrink]);
}

// ---- Finger-curl model, for the resting hand ----

/** How far each finger is folded, thumb first: 0 is straight, 1 is fully curled. */
type FingerCurls = readonly [number, number, number, number, number];

interface Pose {
  readonly curl: FingerCurls;
  /** How far the fingers fan out; 1 is relaxed. */
  readonly spread: number;
  /** Turns the whole hand, in degrees clockwise. */
  readonly turn?: number;
}

interface Finger {
  /** Knuckle position, with the wrist at the origin. */
  readonly base: Vec3;
  /** Resting direction in degrees, 0 pointing straight up. */
  readonly angle: number;
  /** Length of each of the three bones, knuckle to tip. */
  readonly bones: readonly [number, number, number];
  readonly thumb?: boolean;
}

const FINGERS: readonly Finger[] = [
  { base: [-0.3, 0.3, 0.06], angle: -48, bones: [0.34, 0.3, 0.26], thumb: true },
  { base: [-0.24, 0.86, 0], angle: -9, bones: [0.46, 0.28, 0.22] },
  { base: [-0.02, 0.92, 0], angle: 0, bones: [0.5, 0.32, 0.24] },
  { base: [0.19, 0.86, 0], angle: 8, bones: [0.46, 0.3, 0.22] },
  { base: [0.37, 0.72, 0], angle: 18, bones: [0.36, 0.23, 0.19] },
];

const DEGREES = Math.PI / 180;
/** Degrees each joint of a finger bends when fully curled. */
const JOINT_BEND: readonly number[] = [85, 105, 75];

function poseShape(pose: Pose): HandShape {
  const points: Vec3[] = [[0, 0, 0]];

  FINGERS.forEach((finger, index) => {
    const curl = pose.curl[index] ?? 0;
    let [x, y, z] = finger.base;
    points.push([x, y, z]);

    let bend = 0;
    finger.bones.forEach((length, joint) => {
      let heading: number;
      let lift: number;
      if (finger.thumb) {
        // The thumb sweeps across the palm as it curls instead of folding down.
        heading = (finger.angle + curl * (55 + 18 * joint)) * DEGREES;
        lift = curl * (22 + 16 * joint) * DEGREES;
      } else {
        heading = finger.angle * pose.spread * DEGREES;
        bend += curl * (JOINT_BEND[joint] ?? 0) * DEGREES;
        lift = bend;
      }
      x += length * Math.sin(heading) * Math.cos(lift);
      y += length * Math.cos(heading) * Math.cos(lift);
      z += length * Math.sin(lift);
      points.push([x, y, z]);
    });
  });

  const turn = (pose.turn ?? 0) * DEGREES;
  const turned = points.map(([x, y, z]): Vec3 => [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn), z]);
  return fitShape(turned);
}

/** The open hand the Listen screen's player starts from and returns to. */
export const REST_SHAPE: HandShape = poseShape({ curl: [0, 0, 0, 0, 0], spread: 1.25 });

/**
 * The hand shape for a sign, by model label: the real dataset hand for a
 * day of the week, the signer's hand in Souty.mp4 for a signed letter.
 * Returns null for a label with no known shape.
 */
export function shapeForSign(label: string): HandShape | null {
  for (const shapes of [TUNSL_HANDSHAPES, MAS_LETTER_HANDSHAPES]) {
    if (!Object.prototype.hasOwnProperty.call(shapes, label)) continue;
    const landmarks = shapes[label];
    if (landmarks && landmarks.length === HAND_LANDMARK_COUNT) return fitShape(landmarks);
  }
  return null;
}
