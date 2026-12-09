/**
 * One spelling for every way Arabic is written, for matching what speech
 * recognition hands back: no short vowels or tatweel, one alif, ة as ه,
 * ى as ي, hamza seats as their letter, Arabic-Indic digits as 0-9, no
 * punctuation, and Latin text in lower case.
 */
export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/(\d)[.,](\d)/g, "$1.$2")
    .replace(/[^\p{L}\p{N}.\s]|(?<!\d)\.|\.(?!\d)/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
