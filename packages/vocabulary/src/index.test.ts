import { describe, expect, it } from "vitest";
import {
  HAND_LANDMARK_COUNT,
  SIGNS,
  SIGN_CATEGORIES,
  TUNSL_HANDSHAPES,
  MAS_LETTER_HANDSHAPES,
  RETIRED_LABELS,
  WORD_BY_LABEL,
  signsByCategory,
} from "./index";

/**
 * The label -> word mapping the deployed model was validated against.
 * This is a contract with the trained classifier: a diff here must be a
 * deliberate retrain, never a refactoring accident.
 */
const DEPLOYED_MODEL_CONTRACT: Record<string, string> = {
  // In the Tunisian Sign Language Dataset and in Souty.mp4: the greeting and the days of the week.
  "3aslema": "عسلامة",
  thnin: "الاثنين",
  thleth: "الثلاثاء",
  erb3a: "الإربعاء",
  "5mis": "الخميس",
  jom3a: "الجمعة",
  sebt: "السبت",
  a7ad: "الأحد",
  // Added with the Souty.mp4 model: the signs of the ministry's video, named by the project owner.
  "7ajjem": "حجّام",
  bita9a_i3a9a: "بطاقة إعاقة",
  mousa3da_malia: "مساعدة مالية",
  na3am: "نعم",
  matleb_kitebi: "مطلب كتابي",
  bita9a_ta3rif: "بطاقة التعريف",
  chahada_takwin: "شهادة تكوين",
  "3a9d_kra": "عقد كراء",
  wa9tech: "وقتاش",
  osbou3: "أسبوع",
  ba3d: "بعد",
  ena: "أنا",
  "3andi": "عندي",
  famma: "فمّا",
  jib: "جيب",
  noskha: "نسخة",
  narja3lek: "نرجعلك",
  "7adher_milaf_arja3li": "حضّر الملف وارجعلي",
  "7arf_alif": "أ",
  "7arf_ba": "ب",
  "7arf_ta": "ت",
  "7arf_tha": "ث",
  "7arf_jim": "ج",
  "7arf_7a": "ح",
  "7arf_5a": "خ",
  "7arf_dal": "د",
  "7arf_dhal": "ذ",
  "7arf_ra": "ر",
  "7arf_zay": "ز",
  "7arf_sin": "س",
  "7arf_chin": "ش",
  "7arf_sad": "ص",
  "7arf_dhad": "ض",
  "7arf_6a": "ط",
  "7arf_3ayn": "ع",
  "7arf_ghayn": "غ",
  "7arf_fa": "ف",
  "7arf_9af": "ق",
  "7arf_kaf": "ك",
  "7arf_lam": "ل",
  "7arf_mim": "م",
  "7arf_noun": "ن",
  "7arf_ha": "ه",
  "7arf_waw": "و",
  "7arf_ya": "ي",
};

describe("vocabulary", () => {
  it("matches the deployed model's label -> word contract exactly", () => {
    expect({ ...WORD_BY_LABEL }).toEqual(DEPLOYED_MODEL_CONTRACT);
  });

  it("has the 53 signs of Souty.mp4: 19 words of its sentences, 7 days, 27 letters", () => {
    expect(SIGNS).toHaveLength(53);
    expect(signsByCategory("papers")).toHaveLength(19);
    expect(signsByCategory("days")).toHaveLength(7);
    expect(signsByCategory("letters")).toHaveLength(27);
  });

  it("marks every sign learned from one signer alone as still to confirm", () => {
    for (const sign of SIGNS) {
      expect(sign.category === "letters", sign.label).toBe(sign.label.startsWith("7arf_"));
      // The days are in the dataset's photos too, made by many signers.
      expect(sign.source === "tunsl", sign.label).toBe(sign.category === "days" || sign.label === "3aslema");
      if (sign.category !== "days") expect(sign.toConfirm, sign.label).toBeDefined();
    }
  });

  it("lists the days from Monday to Sunday", () => {
    expect(signsByCategory("days").map((sign) => sign.label)).toEqual(["thnin", "thleth", "erb3a", "5mis", "jom3a", "sebt", "a7ad"]);
  });

  it("writes each signed letter as one Arabic letter, each once", () => {
    const letters = SIGNS.filter((sign) => sign.category === "letters").map((sign) => sign.word);
    expect(letters).toHaveLength(27);
    expect(new Set(letters).size).toBe(27);
    for (const letter of letters) expect("أبتثجحخدذرزسشصضطعغفقكلمنهوي".includes(letter) && letter.length === 1, letter).toBe(true);
  });

  it("has unique model labels", () => {
    const labels = SIGNS.map((sign) => sign.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("gives every sign a word and both glosses", () => {
    for (const sign of SIGNS) {
      expect(sign.word.trim(), sign.label).not.toBe("");
      expect(sign.gloss.en.trim(), sign.label).not.toBe("");
      expect(sign.gloss.fr.trim(), sign.label).not.toBe("");
    }
  });

  it("lists every category exactly once, covering all signs", () => {
    expect(new Set(SIGN_CATEGORIES).size).toBe(SIGN_CATEGORIES.length);
    const grouped = SIGN_CATEGORIES.flatMap((category) => signsByCategory(category));
    expect(grouped).toHaveLength(SIGNS.length);
  });

  it("says what to check on every draft word", () => {
    for (const sign of SIGNS) {
      if (sign.toConfirm !== undefined) expect(sign.toConfirm.trim(), sign.label).not.toBe("");
    }
  });
});

describe("hand shapes", () => {
  it("exist for every day of the week, from the dataset's photos, and for nothing else from them", () => {
    // The training notebook exports a shape for every sign of the photos
    // (handshapes.ts in its export folder); only the catalogue's are kept.
    const days = signsByCategory("days").map((sign) => sign.label);
    expect(Object.keys(TUNSL_HANDSHAPES).sort()).toEqual([...days].sort());
  });

  it("exist for every signed letter, from Souty.mp4, and for nothing else from it", () => {
    const letters = SIGNS.filter((sign) => sign.category === "letters").map((sign) => sign.label);
    expect(Object.keys(MAS_LETTER_HANDSHAPES).sort()).toEqual([...letters].sort());
  });

  it("each have 21 finite landmarks, a unit palm, and a sane size", () => {
    for (const [label, shape] of Object.entries({ ...TUNSL_HANDSHAPES, ...MAS_LETTER_HANDSHAPES })) {
      expect(shape, label).toHaveLength(HAND_LANDMARK_COUNT);
      for (const point of shape) {
        expect(point, label).toHaveLength(3);
        for (const value of point) expect(Number.isFinite(value), label).toBe(true);
      }
      const wrist = shape[0];
      const middleKnuckle = shape[9];
      if (!wrist || !middleKnuckle) throw new Error(`${label} is missing landmarks`);
      const palm = Math.hypot(middleKnuckle[0] - wrist[0], middleKnuckle[1] - wrist[1]);
      expect(palm, label).toBeCloseTo(1, 2);
      for (const [x, y] of shape) {
        expect(Math.abs(x), label).toBeLessThan(4);
        expect(Math.abs(y), label).toBeLessThan(4);
      }
    }
  });
});

describe("retired classes", () => {
  it("are listed once each, and never have a word", () => {
    expect(new Set(RETIRED_LABELS).size).toBe(RETIRED_LABELS.length);
    for (const label of RETIRED_LABELS) expect(label in WORD_BY_LABEL, label).toBe(false);
  });
});
