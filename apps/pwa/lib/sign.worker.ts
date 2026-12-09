/**
 * Sign recognition off the main thread: MediaPipe hand tracking (GPU through
 * an OffscreenCanvas, else CPU) and the sign reader run here, so the camera
 * view, the overlay and taps never wait on them. Started by lib/signEngine.ts.
 *
 * A classic (not module) worker: MediaPipe loads its WASM glue with
 * importScripts, which module workers do not have.
 */
import { subscribeLoadProgress } from "@/lib/assets";
import { getRecognizer, SignSession } from "@/lib/recognizer";
import type { FromWorker, ToWorker } from "@/lib/signWorkerProtocol";

/** The parts of DedicatedWorkerGlobalScope used here (the app compiles against the DOM types). */
interface WorkerScope {
  postMessage(message: FromWorker): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
}
const scope = self as unknown as WorkerScope;
const post = (message: FromWorker) => scope.postMessage(message);

let session: SignSession | null = null;

const unsubscribe = subscribeLoadProgress((percent) => post({ type: "progress", percent }));

/**
 * The first frame MediaPipe reads compiles its GPU programs: about 5 s on a
 * laptop, longer on a phone. Paid here, on a blank frame, while the user is
 * still on the landing screen, instead of on the first camera frame. Its
 * timestamp (1 ms) is below any camera frame's, as VIDEO mode requires.
 */
function warmUp(recognizer: Awaited<ReturnType<typeof getRecognizer>>) {
  try {
    recognizer.landmarker.detectForVideo(new OffscreenCanvas(64, 64), 1);
  } catch (err) {
    console.warn("Sign recognizer warm-up failed; the first camera frame will be slower", err);
  }
}

getRecognizer()
  .then((recognizer) => {
    warmUp(recognizer);
    session = new SignSession(recognizer);
    post({ type: "ready" });
  })
  .catch((err: unknown) => post({ type: "failed", message: err instanceof Error ? err.message : String(err) }))
  .finally(unsubscribe);

scope.onmessage = ({ data: message }) => {
  if (message.type === "reset") {
    session?.reset();
    return;
  }
  const { id, bitmap, timeMs } = message;
  try {
    if (!session) throw new Error("recognizer not ready");
    post({ type: "result", id, result: session.process(bitmap, bitmap.width, bitmap.height, timeMs) });
  } catch (err) {
    post({ type: "frame-error", id, message: err instanceof Error ? err.message : String(err) });
  } finally {
    bitmap.close();
  }
};
