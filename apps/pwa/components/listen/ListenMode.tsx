"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Camera, Cloud, CloudOff, Delete, House, Mic, MicOff, Play, Settings, Square, Trash2 } from "lucide-react";
import { Ripples } from "@/components/Celebrate";
import { loadAvatar, SignAvatar } from "@/components/listen/SignAvatar";
import { SignPlayer } from "@/components/listen/SignPlayer";
import { LogoMark } from "@/components/Logo";
import { Flow, IconTile, SoundBars, TwoHands } from "@/components/Pictograms";
import { SignGlyph } from "@/components/SignGlyph";
import { StatusDialog } from "@/components/StatusDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { clerkSentence, type ClerkSentence } from "@/lib/avatar";
import { heardToSigns, type HeardWord } from "@/lib/listen";
import { cn } from "@/lib/utils";

/** How long the armed "clear" button waits for its confirming second tap. */
const CLEAR_CONFIRM_MS = 3000;

/** Screen-reader names; the screen shows icons, and the heard words. */
const LABELS = {
  home: "ارجع للصفحة الرئيسية",
  toCamera: "بدّل للكاميرا: إشارات ← صوت",
  guide: "الإشارات اللي يعرفها التطبيق",
  listen: "اضغط واحكي",
  stop: "وقّف السماع",
  replay: "عاود وري الجملة بالإشارات",
  removeLast: "امسح آخر كلمة",
  clear: "امسح الجملة الكل",
  clearArmed: "أكّد: امسح الجملة الكل",
  how: "اضغط على الميكرو واحكي: كل كلمة تولّي إشارة",
  listening: "قاعد نسمع",
  paused: "الميكرو مسكّر",
  online: "الصوت يتبعث للإنترنت باش يتفهم",
  unsupported: "المتصفح هذا ما يسمعش الكلام: حلّ التطبيق في Chrome",
  denied: "الميكرو مسكّر: حلّ الإذن متاعو من إعدادات المتصفح",
  offline: "باش يفهم الكلام يلزمو إنترنت: ثبّت في الإنترنت وعاود",
  retry: "عاود جرّب",
} as const;

/**
 * Voice to sign, the mirror of sign to voice: a hearing person taps the
 * microphone and talks; every heard word is added to the sentence below,
 * and the hand above signs the new words one after another. Tap a word to
 * see its sign again, or play the whole sentence.
 */
export default function ListenMode({
  onClose,
  onGuide,
  onSwitchToCamera,
}: {
  onClose: () => void;
  onGuide: () => void;
  /** Straight to sign to voice, without the home screen: the two people take turns. */
  onSwitchToCamera?: () => void;
}) {
  const [words, setWords] = useState<HeardWord[]>([]);
  /** What the player plays: words `from` to `to`, again each time `key` changes. */
  const [play, setPlay] = useState({ from: 0, to: 0, key: 0 });
  const [current, setCurrent] = useState<number | null>(null);
  /**
   * A clerk's whole sentence (S2, S4) is signed by the avatar instead, from
   * the word `start` on; played again each time `key` changes.
   */
  const [avatar, setAvatar] = useState<{ sentence: ClerkSentence; start: number; key: number } | null>(null);
  /** The sentence the avatar is signing right now, so its next words do not start it over. */
  const avatarPlayingRef = useRef<ClerkSentence | null>(null);
  /** Words before this index already made a sentence: a new one is looked for after it. */
  const sentenceFromRef = useRef(0);
  const [clearArmed, setClearArmed] = useState(false);
  const wordsBoxRef = useRef<HTMLDivElement | null>(null);

  /** The words as of the last change: a phrase can arrive before React has rendered the one before it. */
  const wordsRef = useRef<HeardWord[]>([]);
  const changeWords = useCallback((next: HeardWord[]) => {
    wordsRef.current = next;
    setWords(next);
  }, []);

  const onPhrase = useCallback(
    (text: string) => {
      const heard = heardToSigns(text);
      if (heard.length === 0) return;
      navigator.vibrate?.(30);
      const start = wordsRef.current.length;
      const all = [...wordsRef.current, ...heard];
      changeWords(all);
      // A clerk's sentence may come in two phrases: look at what was heard since the last one.
      const from = Math.min(sentenceFromRef.current, start);
      const sentence = clerkSentence(all.slice(from));
      if (sentence) {
        sentenceFromRef.current = all.length;
        // The rest of a sentence being signed is already in it.
        if (avatarPlayingRef.current === sentence) return;
        avatarPlayingRef.current = sentence;
        setAvatar((a) => ({ sentence, start: from, key: (a?.key ?? 0) + 1 }));
        return;
      }
      if (avatarPlayingRef.current) return;
      setAvatar(null);
      // The new words are signed as soon as they are heard.
      setPlay((p) => ({ from: start, to: start + heard.length, key: p.key + 1 }));
    },
    [changeWords]
  );
  const speech = useSpeechRecognition(onPhrase);

  // The avatar's motion is fetched ahead, so it plays at once, and offline after.
  useEffect(() => {
    void loadAvatar("S2").catch(() => {});
    void loadAvatar("S4").catch(() => {});
  }, []);

  const replayAvatar = () => {
    if (!avatar) return;
    avatarPlayingRef.current = avatar.sentence;
    setAvatar({ ...avatar, key: avatar.key + 1 });
  };
  const stopAvatar = () => {
    avatarPlayingRef.current = null;
    setAvatar(null);
  };
  const onAvatarWord = (label: string | null) => {
    if (!avatar || label === null) return setCurrent(null);
    const i = words.findIndex((w, k) => k >= avatar.start && w.label === label);
    setCurrent(i >= 0 ? i : null);
  };
  const listening = speech.status === "listening";
  const hasWords = words.length > 0;

  // Disarm "clear" after a while, or as soon as the sentence changes.
  useEffect(() => {
    if (!clearArmed) return;
    const timer = setTimeout(() => setClearArmed(false), CLEAR_CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [clearArmed]);
  useEffect(() => setClearArmed(false), [words.length]);

  // Keep the newest word in view.
  useEffect(() => {
    const box = wordsBoxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [words.length]);

  const playRange = (from: number, to: number) => {
    stopAvatar();
    setPlay((p) => ({ from, to, key: p.key + 1 }));
  };

  const failure =
    speech.status === "unsupported" ? "unsupported" : speech.status === "denied" ? "denied" : speech.status === "offline" ? "offline" : null;

  return (
    <div className="safe-top safe-x safe-bottom mx-auto flex h-[100dvh] max-w-md flex-col overflow-hidden">
      <header dir="rtl" className="mb-2 flex shrink-0 items-center justify-between gap-2 px-1 py-1">
        <span className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-12 w-12" onClick={onClose} aria-label={LABELS.home}>
            <House className="h-6 w-6" strokeWidth={2.2} />
          </Button>
          {onSwitchToCamera && (
            <Button variant="outline" size="icon" className="h-12 w-12 border-foreground bg-foreground text-background hover:bg-foreground" onClick={onSwitchToCamera} aria-label={LABELS.toCamera}>
              <Camera className="h-6 w-6" strokeWidth={2.2} />
            </Button>
          )}
        </span>
        <span className="flex items-center gap-2">
          <span role="status" className="sr-only">
            {listening ? LABELS.listening : LABELS.paused}
          </span>
          <LogoMark className="h-8" small />
          <span
            aria-hidden="true"
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full border-2 border-border",
              listening ? "bg-card" : "bg-muted text-foreground"
            )}
          >
            {listening ? (
              <span className="h-2.5 w-2.5 animate-pulse-glow rounded-full bg-highlight" />
            ) : (
              <MicOff className="h-3.5 w-3.5" strokeWidth={2.6} />
            )}
          </span>
        </span>
        <Button variant="outline" size="icon" className="h-12 w-12" onClick={onGuide} aria-label={LABELS.guide}>
          <BookOpen className="h-6 w-6" strokeWidth={2.2} />
        </Button>
      </header>

      {/* The stage: the hand signing what was heard. */}
      <Card className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden p-3">
        {/* Listening: a lit microphone in the corner, like the lit hands on the camera. */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-3 top-3 z-10 flex h-10 items-center gap-1.5 rounded-full border-2 px-2.5 transition-colors",
            listening ? "border-foreground bg-highlight text-highlight-foreground" : "border-dashed border-border bg-card text-foreground/50"
          )}
        >
          <Mic className="h-5 w-5" strokeWidth={2.4} />
          {listening && <SoundBars />}
          {!speech.local && <Cloud role="img" aria-label={LABELS.online} className="h-4 w-4 opacity-80" />}
        </span>

        {avatar ? (
          <SignAvatar
            sentence={avatar.sentence}
            playKey={avatar.key}
            onWord={onAvatarWord}
            onEnd={() => (avatarPlayingRef.current = null)}
            atRest={
              <Button
                size="icon"
                className="absolute h-24 w-24 bg-highlight text-highlight-foreground"
                onClick={replayAvatar}
                aria-label={LABELS.replay}
              >
                <Play className="h-11 w-11 translate-x-0.5" fill="currentColor" />
              </Button>
            }
          />
        ) : hasWords ? (
          <SignPlayer
            words={words}
            from={play.from}
            to={play.to}
            playKey={play.key}
            onCurrent={setCurrent}
            atRest={
              <Button
                size="icon"
                className="absolute h-24 w-24 bg-highlight text-highlight-foreground"
                onClick={() => playRange(0, words.length)}
                aria-label={LABELS.replay}
              >
                <Play className="h-11 w-11 translate-x-0.5" fill="currentColor" />
              </Button>
            }
          />
        ) : (
          /* Nothing heard yet: talk, it becomes words, the words become signs. */
          <div role="img" aria-label={LABELS.how} className="flex flex-col items-center gap-6">
            <span className="relative flex h-36 w-36 items-center justify-center">
              {listening && <Ripples />}
              <span
                className={cn(
                  "relative flex h-32 w-32 items-center justify-center rounded-full border-2 border-foreground shadow-[0_5px_0_var(--foreground)] transition-colors",
                  listening ? "bg-highlight text-highlight-foreground" : "bg-secondary text-foreground"
                )}
              >
                {listening ? <SoundBars className="h-12 [&>span]:w-[7px]" /> : <Mic className="h-16 w-16" strokeWidth={1.8} />}
              </span>
            </span>
            <Flow
              steps={[
                <IconTile key="mic" icon={Mic} className="bg-highlight text-highlight-foreground" />,
                <IconTile key="words" className="w-auto px-3">
                  <span className="flex gap-1">
                    <span className="h-2.5 w-5 rounded-full bg-foreground" />
                    <span className="h-2.5 w-3 rounded-full bg-foreground/60" />
                  </span>
                </IconTile>,
                <IconTile key="hands" className="w-auto px-3">
                  <TwoHands iconClassName="h-6 w-6" animated />
                </IconTile>,
              ]}
            />
          </div>
        )}

        {/* What is being heard right now, before it becomes words. */}
        {listening && speech.interim && (
          <p
            dir="rtl"
            lang="ar"
            className="absolute inset-x-4 bottom-3 z-10 animate-fade-in-up truncate rounded-full border-2 border-foreground bg-card px-4 py-1.5 text-center font-display text-lg font-bold text-foreground/70 shadow-[0_3px_0_var(--foreground)]"
          >
            {speech.interim}
          </p>
        )}

        {failure && (
          <StatusDialog
            className="z-20"
            ariaLabel={LABELS[failure]}
            icon={
              failure === "offline" ? (
                <CloudOff aria-hidden="true" className="h-14 w-14 text-destructive" strokeWidth={2} />
              ) : (
                <MicOff aria-hidden="true" className="h-14 w-14 text-destructive" strokeWidth={2} />
              )
            }
            action={
              failure !== "unsupported" && (
                <Button onClick={speech.toggle} size="icon" className="h-16 w-16" aria-label={LABELS.retry}>
                  <Mic className="h-7 w-7" strokeWidth={2.4} />
                </Button>
              )
            }
          >
            {failure === "denied" && (
              <Flow steps={[<IconTile key="settings" icon={Settings} />, <IconTile key="mic" icon={Mic} className="bg-mint text-white" />]} />
            )}
          </StatusDialog>
        )}
      </Card>

      {/* The sentence heard so far, and its controls: the same panel as sign to voice. */}
      <Card className="mt-3 shrink-0">
        <CardContent className="pt-4">
          {hasWords ? (
            <div ref={wordsBoxRef} dir="rtl" lang="ar" className="flex max-h-[7.5rem] flex-wrap items-center gap-2 overflow-y-auto">
              {words.map((word, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => playRange(i, i + 1)}
                  aria-label={word.text}
                  className={cn(
                    "flex items-center gap-1.5 rounded-2xl border-2 px-2.5 py-1 font-display text-2xl font-extrabold leading-snug transition-colors active:scale-95",
                    clearArmed
                      ? "border-dashed border-destructive bg-card text-foreground/40 line-through"
                      : i === current
                        ? "scale-105 border-foreground bg-highlight text-highlight-foreground shadow-[0_3px_0_var(--foreground)]"
                        : word.label || word.picture
                          ? "border-border bg-secondary text-foreground"
                          : "border-dashed border-border bg-card text-foreground/45",
                    "animate-pop-in"
                  )}
                >
                  {word.picture && (
                    <span aria-hidden="true" className="text-xl leading-none">
                      {word.picture}
                    </span>
                  )}
                  {word.label && <SignGlyph label={word.label} className="h-7 w-7" />}
                  {word.text}
                </button>
              ))}
            </div>
          ) : (
            <Flow
              className="py-2 opacity-70"
              steps={[
                <IconTile key="mic" icon={Mic} />,
                <IconTile key="hands" className="w-auto px-3">
                  <TwoHands iconClassName="h-6 w-6" />
                </IconTile>,
              ]}
            />
          )}
        </CardContent>

        <CardFooter dir="rtl" className="flex items-center gap-2 pt-0">
          <Button
            variant="outline"
            size="icon"
            className="h-14 w-14"
            disabled={!hasWords}
            onClick={() => (avatar ? replayAvatar() : playRange(0, words.length))}
            aria-label={LABELS.replay}
          >
            <Play className="h-6 w-6" fill="currentColor" />
          </Button>
          <span className="relative h-14 flex-1">
            {!listening && !hasWords && !failure && (
              <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-primary/25 [animation-duration:2.2s]" />
            )}
            <Button
              className={cn("relative h-14 w-full", listening && "bg-foreground text-background")}
              disabled={speech.status === "unsupported"}
              onClick={speech.toggle}
              aria-pressed={listening}
              aria-label={listening ? LABELS.stop : LABELS.listen}
            >
              {listening ? (
                <>
                  <Square className="h-6 w-6" fill="currentColor" />
                  <SoundBars />
                </>
              ) : (
                <Mic className="h-7 w-7" strokeWidth={2.4} />
              )}
            </Button>
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-14 w-14"
            disabled={!hasWords}
            onClick={() => {
              const next = words.slice(0, -1);
              changeWords(next);
              setCurrent(null);
              sentenceFromRef.current = Math.min(sentenceFromRef.current, next.length);
              if (avatar && next.length <= avatar.start) stopAvatar();
            }}
            aria-label={LABELS.removeLast}
          >
            <Delete className="h-6 w-6" strokeWidth={2.2} />
          </Button>
          <Button
            variant="destructive"
            size="icon"
            className={cn("h-14 w-14", clearArmed && "scale-110 animate-pulse ring-4 ring-destructive/60")}
            disabled={!hasWords}
            onClick={() => {
              if (clearArmed) {
                setClearArmed(false);
                changeWords([]);
                setCurrent(null);
                sentenceFromRef.current = 0;
                stopAvatar();
                setPlay((p) => ({ from: 0, to: 0, key: p.key }));
              } else {
                setClearArmed(true);
                navigator.vibrate?.(20);
              }
            }}
            aria-label={clearArmed ? LABELS.clearArmed : LABELS.clear}
          >
            <Trash2 className={clearArmed ? "h-7 w-7" : "h-6 w-6"} strokeWidth={clearArmed ? 2.8 : 2.2} />
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
