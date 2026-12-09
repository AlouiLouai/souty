"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { allClips, clipForSentence } from "@/lib/voice";

/** A clip that never reports its end is given up after this. */
const CLIP_TIMEOUT_MS = 15_000;

/** 0.02 s of silence. Played inside a tap, it lets iOS start this element's later clips without another tap. */
const SILENCE =
  "data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

/**
 * One audio element for the whole app, played by the tap. iOS plays a media
 * element even with the silent switch on, but mutes Web Audio when it is on.
 */
let sharedAudio: HTMLAudioElement | null = null;

/**
 * Clip URL -> object URL of its bytes. A blob URL needs no range requests,
 * which iOS makes for media and the service worker cannot answer. A failed
 * fetch is forgotten, so the next tap retries.
 */
const clipUrls = new Map<string, Promise<string>>();

function loadClip(url: string): Promise<string> {
  let value = clipUrls.get(url);
  if (!value) {
    value = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return URL.createObjectURL(new Blob([await res.arrayBuffer()], { type: "audio/mpeg" }));
    });
    value.catch(() => clipUrls.delete(url));
    clipUrls.set(url, value);
  }
  return value;
}

/**
 * Says the signed sentence in its recorded voice. Only a whole recorded
 * sentence is spoken (lib/voice.ts); anything else stays silent.
 */
export function useSpeech() {
  const [supported, setSupported] = useState(false);
  /** True while the sentence is being played, for the speaking animation. */
  const [speaking, setSpeaking] = useState(false);
  /** True when the last sentence could not be played (no file, or the phone refused): shown as a muted speaker. */
  const [failed, setFailed] = useState(false);
  /** Bumped on every speak; a stale run stops at its next step. */
  const runRef = useRef(0);
  /** Ends the clip being played, so a new request is not left waiting for it. */
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setSupported(typeof Audio !== "undefined");
    // Fetch the sentence clips once: the service worker keeps them for offline use.
    const idle = window.setTimeout(() => {
      for (const url of allClips()) void loadClip(url).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(idle);
  }, []);

  const stop = useCallback(() => {
    runRef.current++;
    cancelRef.current?.();
    sharedAudio?.pause();
    setSpeaking(false);
  }, []);

  /** Plays the signed sentence. Call it from the tap handler (browsers require a gesture for audio). */
  const speak = useCallback(
    (words: readonly string[]) => {
      const url = clipForSentence(words);
      if (!supported || !url) return;
      stop();
      const run = runRef.current;
      // Start the shared element inside the tap, before any await: iOS then lets it play the clip that follows.
      sharedAudio ??= new Audio();
      const audio = sharedAudio;
      audio.src = SILENCE;
      audio.play().catch(() => {});

      setSpeaking(true);
      void (async () => {
        try {
          const src = await loadClip(url);
          if (run !== runRef.current) return;
          await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(done, CLIP_TIMEOUT_MS);
            function done() {
              window.clearTimeout(timer);
              audio.onended = null;
              audio.onerror = null;
              if (cancelRef.current === done) cancelRef.current = null;
              resolve();
            }
            audio.onended = done;
            audio.onerror = () => {
              done();
              reject(new Error("audio element error"));
            };
            cancelRef.current = done;
            audio.src = src;
            audio.play().catch((error) => {
              done();
              reject(error);
            });
          });
          if (run === runRef.current) setFailed(false);
        } catch (err) {
          console.error("Could not play the sentence's voice", err);
          if (run === runRef.current) setFailed(true);
        } finally {
          if (run === runRef.current) setSpeaking(false);
        }
      })();
    },
    [stop, supported]
  );

  useEffect(() => stop, [stop]);

  return { supported, speaking, failed, speak };
}
