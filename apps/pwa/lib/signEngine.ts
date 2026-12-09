/**
 * Where sign recognition runs. In a Web Worker when the browser can (camera
 * frames go over as transferred ImageBitmaps), so hand tracking never blocks
 * the camera view, the overlay or a tap. On the main thread otherwise: no
 * OffscreenCanvas (Safari before 16.4), MediaPipe refusing the worker
 * (it needs a DOM canvas on Safari before 17), or a worker that dies.
 */
import { publishLoadProgress } from "@/lib/assets";
import { cacheLoadedResources } from "@/lib/offline";
import { getRecognizer, SignSession, type SignFrameResult } from "@/lib/recognizer";
import type { FromWorker, ToWorker } from "@/lib/signWorkerProtocol";

export interface SignEngine {
  readonly kind: "worker" | "main";
  /** Reads the video's current frame, captured at `timeMs` (performance.now()); timestamps must increase. */
  detect(video: HTMLVideoElement, timeMs: number): Promise<SignFrameResult>;
  /** Starts from an empty sign window. */
  reset(): void;
}

/**
 * A frame the worker has not answered by then is given up, so the camera
 * loop never stalls on a hung worker. Generous: a slow phone's frame must
 * not be mistaken for a hang.
 */
const FRAME_TIMEOUT_MS = 10_000;

function canUseWorker() {
  return (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap === "function"
  );
}

async function startMainThread(): Promise<SignEngine> {
  const session = new SignSession(await getRecognizer());
  return {
    kind: "main",
    detect: async (video, timeMs) => session.process(video, video.videoWidth, video.videoHeight, timeMs),
    reset: () => session.reset(),
  };
}

function startWorker(): Promise<SignEngine> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./sign.worker.ts", import.meta.url), { name: "souty-signs" });
    const inFlight = new Map<number, { resolve: (r: SignFrameResult) => void; reject: (e: Error) => void }>();
    let nextId = 0;
    let ready = false;
    /** Set once the worker died after starting: everything continues on the main thread. */
    let fallback: Promise<SignEngine> | null = null;

    const send = (message: ToWorker, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    const settle = (id: number) => {
      const entry = inFlight.get(id);
      inFlight.delete(id);
      return entry;
    };

    const die = (error: Error) => {
      worker.terminate();
      for (const entry of inFlight.values()) entry.reject(error);
      inFlight.clear();
      if (!ready) {
        reject(error);
        return;
      }
      console.error("Sign worker stopped, recognizing on the main thread", error);
      fallback ??= startMainThread();
    };

    const engine: SignEngine = {
      kind: "worker",
      async detect(video, timeMs) {
        if (fallback) return (await fallback).detect(video, timeMs);
        const bitmap = await createImageBitmap(video);
        return new Promise<SignFrameResult>((resolveFrame, rejectFrame) => {
          const id = nextId++;
          const timer = window.setTimeout(() => {
            settle(id)?.reject(new Error("sign worker did not answer in time"));
          }, FRAME_TIMEOUT_MS);
          inFlight.set(id, {
            resolve: (result) => {
              window.clearTimeout(timer);
              resolveFrame(result);
            },
            reject: (error) => {
              window.clearTimeout(timer);
              rejectFrame(error);
            },
          });
          send({ type: "frame", id, bitmap, timeMs }, [bitmap]);
        });
      },
      reset() {
        if (fallback) void fallback.then((engine) => engine.reset());
        else send({ type: "reset" });
      },
    };

    worker.onmessage = ({ data: message }: MessageEvent<FromWorker>) => {
      switch (message.type) {
        case "progress":
          publishLoadProgress(message.percent);
          break;
        case "ready":
          ready = true;
          void cacheLoadedResources(); // the worker's own script, for offline starts
          resolve(engine);
          break;
        case "failed":
          die(new Error(message.message));
          break;
        case "result":
          settle(message.id)?.resolve(message.result);
          break;
        case "frame-error":
          settle(message.id)?.reject(new Error(message.message));
          break;
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      die(new Error(event.message || "sign worker failed"));
    };
  });
}

async function start(): Promise<SignEngine> {
  if (canUseWorker()) {
    try {
      return await startWorker();
    } catch (err) {
      console.warn("Sign recognition worker unavailable, using the main thread", err);
    }
  }
  return startMainThread();
}

let pending: Promise<SignEngine> | null = null;

/**
 * Shared engine, created on first call. Calling it early (the landing
 * screen) warms the model so the scanner opens ready. A failed start is not
 * kept, so the next call retries.
 */
export function getSignEngine(): Promise<SignEngine> {
  pending ??= start().catch((err) => {
    pending = null;
    throw err;
  });
  return pending;
}
