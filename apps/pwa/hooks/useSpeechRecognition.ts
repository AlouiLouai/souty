"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** The browser's speech recogniser, as much of it as the app uses. TypeScript's DOM types do not declare it. */
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  /** Chrome 139+: recognise on the phone; audio never leaves it. */
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface RecognizerClass {
  new (): Recognizer;
  /** Chrome 139+: whether a language can be recognised on the phone. */
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

/** Tunisian Arabic. */
const LANG = "ar-TN";

function recognizerClass(): RecognizerClass | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** The microphone was granted once on this page: later taps start at once. */
let micGranted = false;

/**
 * Asks for the microphone the standard way, like the camera does. Mobile
 * browsers (Chrome on Android, Safari on iOS) often start speech
 * recognition without showing a permission prompt and then fail or stay
 * silent; desktop Chrome shows one. The stream is closed at once, so the
 * recogniser can take the microphone. "unavailable" (no microphone API, or
 * no microphone found) lets the recogniser try and report its own error.
 */
async function askForMicrophone(): Promise<"granted" | "denied" | "unavailable"> {
  if (!navigator.mediaDevices?.getUserMedia) return "unavailable";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    micGranted = true;
    return "granted";
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    return name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable";
  }
}

export type ListenStatus =
  /** Not listening. */
  | "idle"
  | "listening"
  /** The browser has no speech recognition. */
  | "unsupported"
  /** The microphone permission was refused. */
  | "denied"
  /** The recogniser needs the network and has none. */
  | "offline";

/**
 * Listens to a hearing person, in Tunisian Arabic, and hands each finished
 * phrase to `onPhrase`; what is being said right now is in `interim`.
 *
 * Where the browser can recognise Tunisian Arabic on the phone, it does
 * (`local` is then true). Otherwise the browser's own service does it,
 * which sends the audio to that service (Google for Chrome, Apple for
 * Safari) and needs the network: `local` is false and the screen shows it.
 *
 * Mobile browsers end a session after a pause; while the user wants to
 * listen, a new one is started at once.
 */
export function useSpeechRecognition(onPhrase: (text: string) => void) {
  const [status, setStatus] = useState<ListenStatus>("idle");
  const [interim, setInterim] = useState("");
  const [local, setLocal] = useState(false);
  const recognizerRef = useRef<Recognizer | null>(null);
  /** The user wants to listen: an ended session is restarted. */
  const wantedRef = useRef(false);
  const onPhraseRef = useRef(onPhrase);
  useEffect(() => {
    onPhraseRef.current = onPhrase;
  }, [onPhrase]);

  useEffect(() => {
    const Class = recognizerClass();
    if (!Class) {
      setStatus("unsupported");
      return;
    }
    let cancelled = false;
    Class.available?.({ langs: [LANG], processLocally: true })
      .then((answer) => {
        if (!cancelled) setLocal(answer === "available");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      wantedRef.current = false;
      recognizerRef.current?.abort();
    };
  }, []);

  const begin = useCallback(() => {
    const Class = recognizerClass();
    if (!Class) return;
    const recognizer = new Class();
    recognizer.lang = LANG;
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.maxAlternatives = 1;
    if (local) recognizer.processLocally = true;

    recognizer.onresult = (event) => {
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result?.[0]?.transcript.trim() ?? "";
        if (!result || !text) continue;
        if (result.isFinal) onPhraseRef.current(text);
        else pending += `${text} `;
      }
      setInterim(pending.trim());
    };
    recognizer.onerror = (event) => {
      // "no-speech" and "aborted" only mean a quiet or cut session: onend restarts it.
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        wantedRef.current = false;
        setStatus("denied");
      } else if (event.error === "network") {
        wantedRef.current = false;
        setStatus("offline");
      } else if (event.error === "language-not-supported") {
        wantedRef.current = false;
        setStatus("unsupported");
      }
    };
    recognizer.onend = () => {
      setInterim("");
      if (recognizerRef.current !== recognizer) return;
      if (wantedRef.current) {
        try {
          recognizer.start();
          return;
        } catch {
          wantedRef.current = false;
        }
      }
      recognizerRef.current = null;
      setStatus((current) => (current === "listening" ? "idle" : current));
    };

    recognizerRef.current?.abort();
    recognizerRef.current = recognizer;
    wantedRef.current = true;
    try {
      recognizer.start();
      setStatus("listening");
    } catch {
      wantedRef.current = false;
      recognizerRef.current = null;
      setStatus("idle");
    }
  }, [local]);

  const end = useCallback(() => {
    wantedRef.current = false;
    recognizerRef.current?.stop();
  }, []);

  /** The microphone prompt is open: further taps wait for it. */
  const askingRef = useRef(false);

  /**
   * Starts listening, or stops. Call it from a tap. The first time, the
   * browser's microphone prompt is shown before listening starts; once
   * granted, listening starts straight from the tap.
   */
  const toggle = useCallback(() => {
    if (wantedRef.current) return end();
    if (micGranted) return begin();
    if (askingRef.current) return;
    askingRef.current = true;
    void askForMicrophone().then((answer) => {
      askingRef.current = false;
      if (answer === "denied") setStatus("denied");
      else begin();
    });
  }, [begin, end]);

  return { status, interim, local, toggle, stop: end };
}
