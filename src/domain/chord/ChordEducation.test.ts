import { describe, expect, it } from "vitest";
import { ChordEducation } from "./ChordEducation";

describe("ChordEducation", () => {
  const education = new ChordEducation();

  it("limits accidentals for beginner and intermediate levels", () => {
    expect(education.getAvailableAccidentals("beginner").map((option) => option.value)).toEqual([
      "flat",
      "natural",
      "sharp",
    ]);
    expect(education.getAvailableAccidentals("advanced").map((option) => option.value)).toEqual([
      "double-flat",
      "flat",
      "natural",
      "sharp",
      "double-sharp",
    ]);
  });

  it("expands chord vocabulary by level", () => {
    expect(education.getAvailableChordQualities("beginner").map((option) => option.value)).toEqual([
      "major",
      "minor",
    ]);
    expect(education.getAvailableExtensions("intermediate").map((option) => option.value)).toContain("maj7");
    expect(education.getAvailableExtensions("advanced").map((option) => option.value)).toContain("13");
  });

  it("hides alterations until advanced level", () => {
    expect(education.getAvailableAlterations("intermediate").map((option) => option.value)).toEqual(["none"]);
    expect(education.getAvailableAlterations("advanced").map((option) => option.value)).toEqual(["none", "b5"]);
  });
});
