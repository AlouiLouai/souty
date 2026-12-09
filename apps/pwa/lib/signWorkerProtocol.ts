/**
 * Messages between the page (lib/signEngine.ts) and the recognition worker
 * (lib/sign.worker.ts). Types only, so neither side bundles the other.
 */
import type { SignFrameResult } from "@/lib/recognizer";

export type ToWorker =
  /** A camera frame, transferred; `timeMs` is the page's clock when it was captured. */
  | { readonly type: "frame"; readonly id: number; readonly bitmap: ImageBitmap; readonly timeMs: number }
  /** Drop the sign window (scanner paused, camera switched). */
  | { readonly type: "reset" };

export type FromWorker =
  | { readonly type: "progress"; readonly percent: number }
  | { readonly type: "ready" }
  /** The model could not be loaded in the worker. */
  | { readonly type: "failed"; readonly message: string }
  | { readonly type: "result"; readonly id: number; readonly result: SignFrameResult }
  | { readonly type: "frame-error"; readonly id: number; readonly message: string };
