import { describe, expect, it } from "vitest";
import { SIGNS, WORD_BY_LABEL } from "@souty/vocabulary";
import { VOICE_SENTENCES } from "../lib/voiceSentences";
import { VOICED } from "./voiceText";

/** Removes the short vowels and folds letter variants, leaving the plain spelling. */
const plain = (text: string) =>
  text
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي");

const ENTRIES = SIGNS;

describe("FR-9 voice text: how each word is pronounced when a voice is generated", () => {
  it("names a pronunciation for every word, and only for real labels", () => {
    const labels = new Set(ENTRIES.map((entry) => entry.label));
    // A word several signs share (ايه, لا, عسلامة) is recorded once, under its first label.
    const firstOfWord = new Map<string, string>();
    for (const entry of ENTRIES) if (!firstOfWord.has(entry.word)) firstOfWord.set(entry.word, entry.label);
    for (const label of firstOfWord.values()) expect(VOICED[label], label).toBeTruthy();
    for (const label of Object.keys(VOICED)) expect(labels.has(label) || label in VOICE_SENTENCES, label).toBe(true);
  });

  it("says each whole sentence as its words, with only vowel marks and punctuation added", () => {
    for (const [id, words] of Object.entries(VOICE_SENTENCES)) {
      expect(VOICED[id], id).toBeTruthy();
      expect(plain(VOICED[id]!).replace(/[،؟.!]/g, ""), id).toBe(plain(words.map((label) => WORD_BY_LABEL[label]).join(" ")));
    }
  });

  it("only adds vowel marks to the word the app shows", () => {
    for (const entry of ENTRIES) {
      const voiced = VOICED[entry.label];
      if (!voiced || /^\d+$/.test(entry.word)) continue; // digits are spoken as a number word
      if (entry.category === "letters") continue; // a letter is spoken by its name (باء for ب)
      expect(plain(voiced), `${entry.label}: ${voiced}`).toBe(plain(entry.word));
    }
  });
});
