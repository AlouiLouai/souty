/**
 * The signs Souty speaks today.
 *
 * Each entry ties one output class of the on-device sign model
 * (`apps/pwa/public/models/sign_model.meta.json` → `labels`) to the Tunisian
 * Arabic (Derja) word the app displays and speaks. Words are in Arabic
 * script so text-to-speech voices read them correctly.
 *
 * `label` must match the model's class name exactly. The list is the signs
 * of `Souty.mp4`, the video recorded by the Ministry of Social Affairs. The
 * model knows more classes than this list: a class without an entry is
 * recognised but never shown or spoken (`RETIRED_LABELS`, and "The model"
 * in the root README.md).
 */

export type SignCategory =
  /** The words of the five sentences of the video: a request for a disability card and financial aid. */
  | "papers"
  | "days"
  | "letters";

/** Where the training images for a class come from. */
export type SignSource =
  /**
   * Tunisian Sign Language Dataset (Chakroun & Jerbi, 2023, with ATILS):
   * photos of many signers. These signs are in Souty.mp4 too, and the model
   * learned them from both.
   */
  | "tunsl"
  /**
   * Souty.mp4: one interpreter, in a video sent by the Ministry of Social
   * Affairs. Each sign is seen once or twice, so the model knows this
   * signer's way of making it; another signer is not measured.
   */
  | "mas";

export interface Sign {
  /** Model category name. */
  readonly label: string;
  /** Displayed and spoken word, Tunisian Arabic in Arabic script. */
  readonly word: string;
  /** Meaning, for readers who do not read Arabic. */
  readonly gloss: { readonly en: string; readonly fr: string };
  readonly category: SignCategory;
  readonly source: SignSource;
  /**
   * Present while the word or its meaning is a draft that Deaf signers or
   * interpreters (ATILS) still have to confirm. Says what to check.
   */
  readonly toConfirm?: string;
}

const MAS_TO_CONFIRM = "One signer, seen once or twice: confirm the sign and its word with Deaf signers or interpreters.";
const MAS_LETTER_CUT_TO_CONFIRM =
  "ص, ض and ط are made in one long hold in the video; where one ends and the next starts is our cut. Confirm with Deaf signers or interpreters.";

export const SIGNS: readonly Sign[] = [
  // The signs of Souty.mp4: the request for a disability card and financial aid,
  // signed by one interpreter in a video sent by the Ministry of Social Affairs.
  // Each was named, with its second in the video, by the project owner.
  // عسلامة opens the first sentence; its class was first learned from the TunSL photos.
  { label: "3aslema", word: "عسلامة", gloss: { en: "hello", fr: "bonjour" }, category: "papers", source: "tunsl", toConfirm: MAS_TO_CONFIRM },
  { label: "7ajjem", word: "حجّام", gloss: { en: "barber", fr: "coiffeur" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "bita9a_i3a9a", word: "بطاقة إعاقة", gloss: { en: "disability card", fr: "carte d'handicapé" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "mousa3da_malia", word: "مساعدة مالية", gloss: { en: "financial aid", fr: "aide financière" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "na3am", word: "نعم", gloss: { en: "yes", fr: "oui" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "matleb_kitebi", word: "مطلب كتابي", gloss: { en: "written request", fr: "demande écrite" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "bita9a_ta3rif", word: "بطاقة التعريف", gloss: { en: "identity card", fr: "carte d'identité" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "chahada_takwin", word: "شهادة تكوين", gloss: { en: "training certificate", fr: "attestation de formation" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "3a9d_kra", word: "عقد كراء", gloss: { en: "rental contract", fr: "contrat de location" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "wa9tech", word: "وقتاش", gloss: { en: "when", fr: "quand" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "osbou3", word: "أسبوع", gloss: { en: "week", fr: "semaine" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "ba3d", word: "بعد", gloss: { en: "after", fr: "après" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "ena", word: "أنا", gloss: { en: "I, me", fr: "moi, je" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "3andi", word: "عندي", gloss: { en: "I have", fr: "j'ai" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "famma", word: "فمّا", gloss: { en: "there is", fr: "il y a" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "jib", word: "جيب", gloss: { en: "bring", fr: "apporte" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "noskha", word: "نسخة", gloss: { en: "copy", fr: "copie" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "narja3lek", word: "نرجعلك", gloss: { en: "I come back to you", fr: "je reviens te voir" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7adher_milaf_arja3li", word: "حضّر الملف وارجعلي", gloss: { en: "prepare the file and come back to me", fr: "prépare le dossier et reviens me voir" }, category: "papers", source: "mas", toConfirm: MAS_TO_CONFIRM },

  // The days of the week, Monday first: in the TunSL photos and in Souty.mp4.
  { label: "thnin", word: "الاثنين", gloss: { en: "Monday", fr: "lundi" }, category: "days", source: "tunsl" },
  { label: "thleth", word: "الثلاثاء", gloss: { en: "Tuesday", fr: "mardi" }, category: "days", source: "tunsl", toConfirm: "Draft: confirm the word with ATILS." },
  { label: "erb3a", word: "الإربعاء", gloss: { en: "Wednesday", fr: "mercredi" }, category: "days", source: "tunsl", toConfirm: "Draft: confirm the word with ATILS." },
  { label: "5mis", word: "الخميس", gloss: { en: "Thursday", fr: "jeudi" }, category: "days", source: "tunsl" },
  { label: "jom3a", word: "الجمعة", gloss: { en: "Friday", fr: "vendredi" }, category: "days", source: "tunsl", toConfirm: "Draft: confirm the word with ATILS." },
  { label: "sebt", word: "السبت", gloss: { en: "Saturday", fr: "samedi" }, category: "days", source: "tunsl" },
  { label: "a7ad", word: "الأحد", gloss: { en: "Sunday", fr: "dimanche" }, category: "days", source: "tunsl", toConfirm: "Draft: confirm the word with ATILS." },

  // The signed alphabet of the same video: 27 letters (ظ was not named, so it is not taught).
  { label: "7arf_alif", word: "أ", gloss: { en: "the letter alif", fr: "la lettre alif" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ba", word: "ب", gloss: { en: "the letter ba", fr: "la lettre ba" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ta", word: "ت", gloss: { en: "the letter ta", fr: "la lettre ta" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_tha", word: "ث", gloss: { en: "the letter tha", fr: "la lettre tha" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_jim", word: "ج", gloss: { en: "the letter jim", fr: "la lettre jim" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_7a", word: "ح", gloss: { en: "the letter ha (ح)", fr: "la lettre ha (ح)" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_5a", word: "خ", gloss: { en: "the letter kha", fr: "la lettre kha" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_dal", word: "د", gloss: { en: "the letter dal", fr: "la lettre dal" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_dhal", word: "ذ", gloss: { en: "the letter dhal", fr: "la lettre dhal" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ra", word: "ر", gloss: { en: "the letter ra", fr: "la lettre ra" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_zay", word: "ز", gloss: { en: "the letter zay", fr: "la lettre zay" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_sin", word: "س", gloss: { en: "the letter sin", fr: "la lettre sin" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_chin", word: "ش", gloss: { en: "the letter shin", fr: "la lettre shin" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_sad", word: "ص", gloss: { en: "the letter sad", fr: "la lettre sad" }, category: "letters", source: "mas", toConfirm: MAS_LETTER_CUT_TO_CONFIRM },
  { label: "7arf_dhad", word: "ض", gloss: { en: "the letter dad", fr: "la lettre dad" }, category: "letters", source: "mas", toConfirm: MAS_LETTER_CUT_TO_CONFIRM },
  { label: "7arf_6a", word: "ط", gloss: { en: "the letter ta (ط)", fr: "la lettre ta (ط)" }, category: "letters", source: "mas", toConfirm: MAS_LETTER_CUT_TO_CONFIRM },
  { label: "7arf_3ayn", word: "ع", gloss: { en: "the letter ayn", fr: "la lettre ayn" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ghayn", word: "غ", gloss: { en: "the letter ghayn", fr: "la lettre ghayn" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_fa", word: "ف", gloss: { en: "the letter fa", fr: "la lettre fa" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_9af", word: "ق", gloss: { en: "the letter qaf", fr: "la lettre qaf" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_kaf", word: "ك", gloss: { en: "the letter kaf", fr: "la lettre kaf" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_lam", word: "ل", gloss: { en: "the letter lam", fr: "la lettre lam" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_mim", word: "م", gloss: { en: "the letter mim", fr: "la lettre mim" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_noun", word: "ن", gloss: { en: "the letter nun", fr: "la lettre nun" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ha", word: "ه", gloss: { en: "the letter ha (ه)", fr: "la lettre ha (ه)" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_waw", word: "و", gloss: { en: "the letter waw", fr: "la lettre waw" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
  { label: "7arf_ya", word: "ي", gloss: { en: "the letter ya", fr: "la lettre ya" }, category: "letters", source: "mas", toConfirm: MAS_TO_CONFIRM },
];

/** Display order for grouped listings. */
export const SIGN_CATEGORIES: readonly SignCategory[] = ["papers", "days", "letters"];

/**
 * Classes the model knows that the app neither shows nor says: the signs it
 * learned before Souty.mp4 that the video does not show, removed from the
 * catalogue on 7 December 2026. They stay in the model, where they absorb a
 * hand that makes one of them instead of letting it be read as one of ours;
 * a retrain may drop them. The tests accept a class without a word only if
 * it is listed here.
 */
export const RETIRED_LABELS: readonly string[] = Object.freeze([
  // Tunisian Sign Language Dataset, photos
  "3ayla", "5adamet", "5al-3am", "5ou", "assam", "baladya", "banka", "barnamjk", "bent", "bou", "bousta", "car",
  "chabeb", "cv", "dar", "demande", "eben", "enti", "jad", "jadda", "labes", "louage", "lyoum", "ma7kma", "mar2a",
  "metro", "mostawsaf", "n3awnek", "nekteblk", "non", "o5t", "om", "oui", "radio", "sbitar", "se7a", "siye7a",
  "t7eb", "ta3lim", "ta3raf", "ta9ra", "taxi", "telvza", "tfol", "tha9afa", "train", "wzara",
  // One-hand gestures (HaGRID) that stood in for words of the demo sentences
  "Closed_Fist", "Four_Fingers", "OK_Sign", "Open_Palm", "Pointing_Up", "Shaka_Sign", "Three_Fingers", "Thumb_Down",
  "Thumb_Up", "Victory",
]);

/** Model label -> spoken word. */
export const WORD_BY_LABEL: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(SIGNS.map((sign) => [sign.label, sign.word]))
);

export function signsByCategory(category: SignCategory): readonly Sign[] {
  return SIGNS.filter((sign) => sign.category === category);
}

export { HAND_LANDMARK_COUNT, TUNSL_HANDSHAPES, type HandLandmark } from "./handshapes";
export { MAS_LETTER_HANDSHAPES } from "./masHandshapes";
export {
  FINGER_CHAINS,
  PALM_OUTLINE,
  REST_SHAPE,
  shapeForSign,
  type HandShape,
  type Vec3,
} from "./handModel";
