import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WORD_BY_LABEL } from "@souty/vocabulary";
import { allClips, canSpeak, clipForSentence } from "./voice";
import { VOICE_CLIPS } from "./voiceClips";
import { VOICE_SENTENCES } from "./voiceSentences";

const words = (labels: readonly string[]) => labels.map((label) => WORD_BY_LABEL[label]!);

describe("FR-9 the voice is a recorded sentence, with no fallback", () => {
  it.each(Object.keys(VOICE_SENTENCES))("%s, signed exactly, plays its one recording", (id) => {
    expect(clipForSentence(words(VOICE_SENTENCES[id]!))).toBe(VOICE_CLIPS[id]);
    expect(canSpeak(words(VOICE_SENTENCES[id]!))).toBe(true);
  });

  it("says nothing for a part of a sentence, its words out of order, or single words", () => {
    const s1 = VOICE_SENTENCES.S1!;
    expect(canSpeak(words(s1.slice(0, 3)))).toBe(false);
    expect(canSpeak(words([...s1].reverse()))).toBe(false);
    expect(canSpeak(words(["wa9tech"]))).toBe(false);
    expect(canSpeak([])).toBe(false);
  });

  it("ships only the sentence recordings: no word clips", () => {
    expect(Object.keys(VOICE_CLIPS).sort()).toEqual(Object.keys(VOICE_SENTENCES).sort());
    expect(allClips()).toHaveLength(Object.keys(VOICE_SENTENCES).length);
  });
});

describe("FR-9 recorded clips (lib/voiceClips.ts)", () => {
  it("lists each sentence with a current file", () => {
    for (const [id, url] of Object.entries(VOICE_CLIPS)) {
      const [file, query] = url.split("?v=");
      expect(file, id).toBe(`/audio/${id}.mp3`);
      const bytes = readFileSync(new URL(`../public${file}`, import.meta.url));
      // A stale hash means the clip changed without `voice sync`: users would keep the old one.
      expect(createHash("sha256").update(bytes).digest("hex").slice(0, 10), id).toBe(query);
    }
  });
});
