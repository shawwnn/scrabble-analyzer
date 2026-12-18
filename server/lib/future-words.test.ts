import { describe, expect, it } from "vitest";
import { createDictionary } from "./dictionary.js";
import { findFutureWords } from "./future-words.js";

const dictionary = createDictionary(["BIDE", "ABIDE", "ABIDER", "BIDED", "BIDER", "BRIDE", "ABIDERS"]);

describe("future exact-sequence words", () => {
  it("reserves BIDE from BIDEDE and uses two physical bag tiles around it", () => {
    const words = findFutureWords(dictionary, [..."BIDEDE"], "BIDE", ["A", "R"], 2);
    expect(words.find((item) => item.word === "ABIDER")?.bagTiles).toEqual(["A", "R"]);
    expect(words.find((item) => item.word === "ABIDE")?.bagTiles).toEqual(["A"]);
    expect(words.find((item) => item.word === "BIDED")?.bagTiles).toEqual([]);
    expect(words.some((item) => item.word === "BRIDE")).toBe(false);
  });

  it("respects bag counts and the selected upper bound", () => {
    expect(findFutureWords(dictionary, [..."BIDEDE"], "BIDE", ["A"], 2).some((item) => item.word === "ABIDER")).toBe(false);
    expect(findFutureWords(dictionary, [..."BIDEDE"], "BIDE", ["A", "R"], 1).some((item) => item.word === "ABIDER")).toBe(false);
  });

  it("allows a bag blank and rejects a sequence missing from the exact rack", () => {
    expect(findFutureWords(dictionary, [..."BIDEDE"], "BIDE", ["A", "?"], 2).find((item) => item.word === "ABIDER")?.bagTiles).toEqual(["A", "?"]);
    expect(findFutureWords(dictionary, [..."IDEDE?"], "BIDE", ["B", "A", "R"], 2)).toEqual([]);
  });

  it("assigns a rack blank to the letter the bag cannot supply", () => {
    expect(findFutureWords(dictionary, [..."BIDE?"], "BIDE", ["A"], 1).find((item) => item.word === "ABIDER")?.bagTiles).toEqual(["A"]);
  });

  it("finds a twelve-letter word with five distinct bag tiles", () => {
    const longWord = "BIDEDEEARSTO";
    const longDictionary = createDictionary([longWord]);
    const bag = [..."ARSTO"];
    expect(findFutureWords(longDictionary, [..."BIDEDEE"], "BIDE", bag, 5)).toEqual([{ word: longWord, bagTiles: bag }]);
    expect(findFutureWords(longDictionary, [..."BIDEDEE"], "BIDE", bag, 4)).toEqual([]);
    expect(findFutureWords(longDictionary, [..."BIDEDEE"], "BIDE", [..."ARST"], 5)).toEqual([]);
  });
});
