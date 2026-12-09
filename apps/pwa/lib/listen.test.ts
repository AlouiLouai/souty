import { describe, expect, it } from "vitest";
import { heardToSigns } from "./listen";

const labels = (text: string) => heardToSigns(text).map((word) => word.label);

describe("heardToSigns", () => {
  it("finds the sign for each known word, in order", () => {
    expect(labels("أنا حجّام")).toEqual(["ena", "7ajjem"]);
  });

  it("keeps a word with no sign, without a label", () => {
    expect(heardToSigns("أنا كرهبة")).toEqual([
      { text: "أنا", label: "ena" },
      { text: "كرهبه", label: null },
    ]);
  });

  it("forgives spelling: hamza, ta marbuta, and short vowels", () => {
    expect(labels("انا")).toEqual(["ena"]);
    expect(labels("نسخه")).toEqual(["noskha"]);
    expect(labels("حجام")).toEqual(["7ajjem"]);
  });

  it("reads a sign of several words as one", () => {
    expect(labels("عندي بطاقة إعاقة")).toEqual(["3andi", "bita9a_i3a9a"]);
    expect(labels("حضّر الملف وارجعلي")).toEqual(["7adher_milaf_arja3li"]);
  });

  it("joins back a word speech recognition cut in two: وارجع لي, و ارجعلي", () => {
    for (const heard of ["حضر الملف وارجع لي", "حضر الملف و ارجعلي", "حضر الملف و ارجع لي"]) {
      expect(labels(heard), heard).toEqual(["7adher_milaf_arja3li"]);
    }
  });

  it("tries words without a leading و and with or without ال", () => {
    expect(labels("وعندي")).toEqual(["3andi"]);
    expect(labels("خميس")).toEqual(["5mis"]);
    expect(labels("الأسبوع")).toEqual(["osbou3"]);
  });

  it("reads a word with 'to the' or 'with the' joined on", () => {
    expect(labels("ماشي للنسخة")).toEqual([null, "noskha"]);
    expect(labels("بالكرهبة")).toEqual([null]);
    expect(labels("بالنسخة")).toEqual(["noskha"]);
  });

  it("has no sign for a word removed from the catalogue", () => {
    expect(labels("بابا")).toEqual([null]);
    expect(labels("لاباس")).toEqual([null]);
    expect(labels("جوهر")).toEqual([null]);
  });

  it("does not take a signed letter for a heard word", () => {
    // "و" and "ب" in speech are "and" and "with": linking words, left out.
    expect(labels("و ب")).toEqual([]);
    expect(labels("س")).toEqual([null]);
  });

  it("shows the papers a clerk asks for: the two that Souty.mp4 signs with their sign, the others as pictures", () => {
    const heard = heardToSigns("يلزمك شهادة طبية، ونسخة من بطاقة التعريف، وزوز صور شمسية، ومطلب كتابي. تودع الملف في الخدمات الاجتماعية.");
    expect(heard.map((word) => [word.text, word.label, word.picture])).toEqual([
      ["يلزمك", null, "📋"],
      ["شهادة طبية", null, "🩺"],
      ["نسخة", "noskha", undefined],
      ["بطاقة التعريف", "bita9a_ta3rif", "🪪"],
      ["زوز صور", null, "📷"],
      ["مطلب كتابي", "matleb_kitebi", "✍️"],
      ["تودع الملف", null, "📥"],
      ["الخدمات الاجتماعية", null, "🏢"],
    ]);
  });

  it("reads the clerk's phrases as speech recognition spells them", () => {
    expect(labels("شهاده طبيه نسخه من بطاقه التعريف صور شمسيه")).toEqual([null, "noskha", "bita9a_ta3rif", null]);
    expect(labels("توضع الملف في الشؤون الاجتماعيه")).toEqual([null, null]);
  });

  it("ignores punctuation and empty speech", () => {
    expect(labels("نعم؟!")).toEqual(["na3am"]);
    expect(heardToSigns("   ")).toEqual([]);
  });
});
