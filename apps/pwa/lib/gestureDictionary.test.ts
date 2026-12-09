import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSignModelMeta } from "@souty/sign-model";
import { RETIRED_LABELS, SIGNS } from "@souty/vocabulary";
import { gestureToWord, hasWord } from "./gestureDictionary";

const meta = parseSignModelMeta(
  JSON.parse(readFileSync(new URL("../public/models/sign_model.meta.json", import.meta.url), "utf8"))
);

describe("FR-7 spoken vocabulary", () => {
  it("only speaks labels that have a vocabulary word", () => {
    expect(hasWord("noskha")).toBe(true);
    expect(gestureToWord("noskha")).toBe("نسخة");
    expect(hasWord(meta.negative_label)).toBe(false);
    expect(hasWord("not_a_model_class")).toBe(false);
  });

  it("has a word for every sign the shipped model knows, except the retired ones", () => {
    const silent = meta.labels.filter((label) => label !== meta.negative_label && !hasWord(label));
    expect(silent.sort()).toEqual([...RETIRED_LABELS].sort());
  });

  it("never resolves a label through Object.prototype", () => {
    for (const label of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      expect(hasWord(label), label).toBe(false);
    }
  });

  it("shows an unknown label readably instead of a blank", () => {
    expect(gestureToWord("Some_New_Sign")).toBe("Some New Sign");
  });

  it("maps every vocabulary entry to a class the shipped model can output", () => {
    const classes = new Set(meta.labels);
    const orphans = SIGNS.map((sign) => sign.label).filter((label) => !classes.has(label));
    expect(orphans).toEqual([]);
  });

  it("never gives the model's negative class a word", () => {
    expect(SIGNS.some((sign) => sign.label === meta.negative_label)).toBe(false);
  });
});

describe("signs removed from the catalogue", () => {
  it("are still classes of the model, and are never spoken", () => {
    // A photo sign, a one-hand gesture of the old demo sentence, and the sign for ايه that was muted before.
    for (const label of ["sbitar", "Open_Palm", "oui"]) {
      expect(meta.labels, label).toContain(label);
      expect(hasWord(label), label).toBe(false);
    }
  });
});
