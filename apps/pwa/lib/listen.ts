/**
 * Voice to sign: what a hearing person said, cut into the signs Souty knows.
 *
 * Each heard phrase is normalised (`normalizeArabic`) and read left to
 * right in reading order, taking the longest run of words that is a
 * sign's word (some are several words, like "بطاقة إعاقة"). A word with
 * no sign is kept, without a label, so the speaker sees what was not
 * signed. Small spelling differences are forgiven: a leading "و" (and)
 * or "ال" (the) is tried with and without, and a word speech recognition
 * cut in two is joined back ("وارجع لي" is "وارجعلي", "و ارجع" is "وارجع").
 *
 * A clerk's phrases about the papers for a disability card are read as one
 * item each and shown as a picture; the two that Souty.mp4 signs carry
 * their sign as well. Small linking words (من, في, و…) with no sign are
 * left out rather than shown.
 */
import { SIGNS, type Sign } from "@souty/vocabulary";
import { normalizeArabic } from "./arabic";

export interface HeardWord {
  /** The word as it is shown: the sign's own word when there is one. */
  readonly text: string;
  /** The sign for it, or null when Souty has none. */
  readonly label: string | null;
  /** What it means, as a picture, for a phrase from `PHRASES`. */
  readonly picture?: string;
}

/** Longest sign word or phrase, in heard words (a word may come cut in two). */
const MAX_WORDS = 6;

/** Endings Derja writes onto a verb ("to me", "to you") that speech recognition often gives apart. */
const SPLIT_ENDINGS: ReadonlySet<string> = new Set(["لي", "ليا", "لك", "ليك"]);

/** A run of heard words as one phrase: as heard, and with its cut words joined back. */
function spellings(words: readonly string[]): string[] {
  const joined: string[] = [];
  for (const word of words) {
    const last = joined.length - 1;
    if (last >= 0 && joined[last] === "و") joined[last] = `و${word}`;
    else if (last >= 0 && SPLIT_ENDINGS.has(word)) joined[last] += word;
    else joined.push(word);
  }
  const heard = words.join(" ");
  const whole = joined.join(" ");
  return whole === heard ? [heard] : [heard, whole];
}

/**
 * What a clerk says about the disability card, each phrase as it is heard
 * (several ways to say it), what is shown, its sign when Souty.mp4 has one,
 * and a picture. The others have no recorded sign yet.
 */
const PHRASES: readonly { says: readonly string[]; text: string; label: string | null; picture: string }[] = [
  { says: ["يلزمك", "لازمك", "يلزم"], text: "يلزمك", label: null, picture: "📋" },
  { says: ["شهادة طبية"], text: "شهادة طبية", label: null, picture: "🩺" },
  { says: ["بطاقة التعريف", "بطاقة تعريف"], text: "بطاقة التعريف", label: "bita9a_ta3rif", picture: "🪪" },
  { says: ["زوز صور شمسية", "صورتين شمسيتين", "صور شمسية", "زوز صور"], text: "زوز صور", label: null, picture: "📷" },
  { says: ["مطلب كتابي"], text: "مطلب كتابي", label: "matleb_kitebi", picture: "✍️" },
  { says: ["تودع الملف", "توضع الملف", "تحط الملف"], text: "تودع الملف", label: null, picture: "📥" },
  { says: ["الخدمات الاجتماعية", "الشؤون الاجتماعية", "الشؤون الاجتماعيه"], text: "الخدمات الاجتماعية", label: null, picture: "🏢" },
];

const PHRASE_BY_SAYING: ReadonlyMap<string, HeardWord> = new Map(
  PHRASES.flatMap(({ says, text, label, picture }) =>
    says.map((saying) => [normalizeArabic(saying), { text, label, picture }] as const)
  )
);

/** Linking words left out when they have no sign of their own. */
const LINKING_WORDS: ReadonlySet<string> = new Set(["من", "في", "و", "على", "عل", "مع", "متاع", "ب", "ل"]);

/** Normalised word -> sign. */
const LEXICON: ReadonlyMap<string, Sign> = (() => {
  const map = new Map<string, Sign>();
  for (const sign of SIGNS) {
    // A signed letter is not a heard word: "و" and "ب" in speech are "and" and "with".
    if (sign.category === "letters") continue;
    const key = normalizeArabic(sign.word);
    if (key && !map.has(key)) map.set(key, sign);
  }
  return map;
})();

/** Particles written onto the word in Derja: "to the", "with the", "in the". */
const JOINED_ARTICLES = ["لل", "بال", "فال"];

/** The spellings to try for some words: as heard, without "و", without a joined "لل"/"بال", with and without "ال". */
function variants(phrase: string): string[] {
  const out = [phrase];
  let bare = phrase.startsWith("و") && phrase.length > 2 ? phrase.slice(1) : phrase;
  const joined = JOINED_ARTICLES.find((prefix) => bare.startsWith(prefix) && bare.length > prefix.length + 2);
  if (joined) bare = `ال${bare.slice(joined.length)}`;
  if (bare !== phrase) out.push(bare);
  for (const base of [phrase, bare]) {
    if (base.startsWith("ال") && base.length > 3) out.push(base.slice(2));
    else out.push(`ال${base}`);
  }
  return out;
}

function lookup(phrase: string): HeardWord | undefined {
  for (const spelling of variants(phrase)) {
    const said = PHRASE_BY_SAYING.get(spelling);
    if (said) return said;
    const sign = LEXICON.get(spelling);
    if (sign) return { text: sign.word, label: sign.label };
  }
  return undefined;
}

/** A heard phrase, as words: each with its sign when Souty has one. */
export function heardToSigns(text: string): HeardWord[] {
  const words = normalizeArabic(text).split(" ").filter(Boolean);
  const out: HeardWord[] = [];
  let i = 0;
  while (i < words.length) {
    let matched = false;
    for (let size = Math.min(MAX_WORDS, words.length - i); size >= 1; size--) {
      let found: HeardWord | undefined;
      for (const phrase of spellings(words.slice(i, i + size))) found ??= lookup(phrase);
      if (found) {
        out.push(found);
        i += size;
        matched = true;
        break;
      }
    }
    if (!matched) {
      if (!LINKING_WORDS.has(words[i]!)) out.push({ text: words[i]!, label: null });
      i++;
    }
  }
  return out;
}
