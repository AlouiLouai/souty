import {
  FINGER_CHAINS,
  PALM_OUTLINE,
  shapeForSign,
  type HandShape,
} from "@souty/vocabulary";
import { cn } from "@/lib/utils";

/** Half the side of the square the hand is drawn in, in hand units. */
const VIEW = 1.5;
const FINGER_WIDTH = 0.2;
const OUTLINE = 0.13;
const DETAIL_WIDTH = 0.24;
const DETAIL_OUTLINE = 0.09;

function path(
  shape: HandShape,
  indices: readonly number[],
  closed = false,
): string {
  const commands = indices.flatMap((index, position) => {
    const point = shape[index];
    // SVG's y axis points down; hand units point up.
    return point
      ? [
          `${position === 0 ? "M" : "L"}${point[0].toFixed(3)} ${(-point[1]).toFixed(3)}`,
        ]
      : [];
  });
  return commands.join("") + (closed ? "Z" : "");
}

/** Palm and fingers from farthest to nearest the viewer (z points towards the viewer). */
function layers(shape: HandShape) {
  const depth = (indices: readonly number[]) =>
    indices.reduce((sum, index) => sum + (shape[index]?.[2] ?? 0), 0) /
    indices.length;
  return [
    {
      key: "palm",
      d: path(shape, PALM_OUTLINE, true),
      isPalm: true,
      z: depth(PALM_OUTLINE),
    },
    ...FINGER_CHAINS.map((chain, i) => ({
      key: `finger-${i}`,
      d: path(shape, chain),
      isPalm: false,
      // The knuckle belongs to the palm: the tip end says which side the finger is on.
      z: depth(chain.slice(-3)),
    })),
  ].sort((a, b) => a.z - b.z);
}

/** Whether a sign has a hand shape to draw. */
export function hasGlyph(label: string): boolean {
  return shapeForSign(label) !== null;
}

/**
 * A still drawing of one sign's hand shape: the real dataset hand for a
 * day of the week, the signer's hand in Souty.mp4 for a signed letter.
 * Decorative: the word next to it carries the meaning. Renders nothing for
 * a label with no known shape.
 */
export function SignGlyph({
  label,
  ...options
}: { label: string } & DrawingOptions) {
  const shape = shapeForSign(label);
  if (!shape) return null;
  return <HandDrawing shape={shape} {...options} />;
}

interface DrawingOptions {
  className?: string;
  /**
   * For large drawings: each finger outlined on its own, the ones nearest
   * the viewer on top, so folded fingers stay readable.
   */
  detailed?: boolean;
  /** Zoom onto the hand so it fills the box. On by default for detailed drawings. */
  fit?: boolean;
}

/** The fixed view: every hand at the same scale, for rows of small drawings. */
const FULL_VIEW_BOX = `${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`;

/** Room around a fitted hand for its outline, in hand units. */
const FIT_MARGIN = 0.3;
/** A fitted view never zooms in further than this, so a closed fist is not drawn huge. */
const FIT_MIN_SIDE = 1.9;

/**
 * A square view box around the hand itself rather than the fixed one, so
 * the hand fills the drawing. It follows the shape's bounds, which move
 * smoothly while one shape morphs into the next, so the zoom does not jump.
 */
function fittedViewBox(shape: HandShape): string {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of shape) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    // SVG's y axis points down.
    minY = Math.min(minY, -y);
    maxY = Math.max(maxY, -y);
  }
  if (!Number.isFinite(minX)) return FULL_VIEW_BOX;
  const side = Math.max(
    FIT_MIN_SIDE,
    maxX - minX + FIT_MARGIN * 2,
    maxY - minY + FIT_MARGIN * 2,
  );
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return `${(cx - side / 2).toFixed(3)} ${(cy - side / 2).toFixed(3)} ${side.toFixed(3)} ${side.toFixed(3)}`;
}

/** Any hand shape drawn like a sign's: for a sign itself, or a frame of a hand moving between signs. */
export function HandDrawing({
  shape,
  className,
  detailed = false,
  fit = detailed,
}: { shape: HandShape } & DrawingOptions) {
  return (
    <svg
      viewBox={fit ? fittedViewBox(shape) : FULL_VIEW_BOX}
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {detailed ? (
        layers(shape).map(({ key, d, isPalm }) => (
          <g key={key} fill="none">
            <path
              d={d}
              stroke="var(--plum)"
              strokeWidth={DETAIL_WIDTH + DETAIL_OUTLINE}
            />
            <path
              d={d}
              stroke="var(--skin)"
              strokeWidth={DETAIL_WIDTH}
              fill={isPalm ? "var(--skin)" : "none"}
            />
          </g>
        ))
      ) : (
        <SimpleHand shape={shape} />
      )}
    </svg>
  );
}

/** Palm and fingers in one outline: enough for a small drawing. */
function SimpleHand({ shape }: { shape: HandShape }) {
  const palm = path(shape, PALM_OUTLINE, true);
  const fingers = FINGER_CHAINS.map((chain) => path(shape, chain)).join("");
  return (
    <>
      <g stroke="var(--plum)" fill="var(--plum)">
        <path d={palm} strokeWidth={FINGER_WIDTH * 0.9 + OUTLINE} />
        <path d={fingers} strokeWidth={FINGER_WIDTH + OUTLINE} fill="none" />
      </g>
      <g stroke="var(--skin)" fill="var(--skin)">
        <path d={palm} strokeWidth={FINGER_WIDTH * 0.9} />
        <path d={fingers} strokeWidth={FINGER_WIDTH} fill="none" />
      </g>
    </>
  );
}
