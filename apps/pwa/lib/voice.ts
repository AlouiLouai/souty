/**
 * Tunisian voice for the signed sentence: one recording per whole sentence,
 * and nothing else.
 *
 * Only the sentences a Deaf person signs in Souty.mp4 (S1 and S3, see
 * lib/voiceSentences.ts) have a voice, recorded in one breath by a Tunisian
 * speaker. There is no fallback: no word-by-word clips and no browser
 * text-to-speech, whose Arabic voices read Derja with a foreign accent. A
 * sentence that is not exactly one of these is not spoken.
 *
 * Clips are made with `pnpm --filter @souty/pwa voice` (scripts/voice.ts),
 * which also regenerates `voiceClips.ts`.
 */
import { WORD_BY_LABEL } from "@souty/vocabulary";
import { VOICE_CLIPS } from "./voiceClips";
import { VOICE_SENTENCES } from "./voiceSentences";

export const VOICE_DIR = "/audio";

/** A sentence's words, joined by spaces -> its clip, for every recorded sentence. */
const CLIP_BY_SENTENCE: ReadonlyMap<string, string> = new Map(
  Object.entries(VOICE_SENTENCES).flatMap(([id, labels]) => {
    const url = Object.prototype.hasOwnProperty.call(VOICE_CLIPS, id) ? VOICE_CLIPS[id] : undefined;
    return url ? [[labels.map((label) => WORD_BY_LABEL[label]).join(" "), url] as const] : [];
  })
);

/** The clip of a whole recorded sentence, when the words are exactly that sentence, in order; else null. */
export function clipForSentence(words: readonly string[]): string | null {
  return CLIP_BY_SENTENCE.get(words.join(" ")) ?? null;
}

/** Whether these signed words are a sentence with a recorded voice (S1 or S3), so the speak button can play it. */
export function canSpeak(words: readonly string[]): boolean {
  return clipForSentence(words) !== null;
}

/** Every recorded clip, for warming the offline cache. */
export function allClips(): readonly string[] {
  return [...new Set(Object.values(VOICE_CLIPS))];
}
