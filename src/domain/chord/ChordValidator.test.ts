import { describe, expect, it } from "vitest";
import { ChordValidator } from "./ChordValidator";

describe("ChordValidator", () => {
  const validator = new ChordValidator();

  it("accepts theoretically valid free-mode chords", () => {
    expect(
      validator.validate(
        {
          rootLetter: "C",
          accidental: "flat",
          quality: "minor",
          extension: "none",
        },
        { mode: "free" },
      ).valid,
    ).toBe(true);
  });

  it("rejects double accidentals in educational mode by default", () => {
    const result = validator.validate(
      {
        rootLetter: "F",
        accidental: "double-sharp",
        quality: "major",
        extension: "maj7",
      },
      { mode: "educational", level: "intermediate" },
    );

    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("Double accidentals");
  });

  it("allows configurable educational restrictions", () => {
    const result = validator.validate(
      {
        rootLetter: "G",
        accidental: "natural",
        quality: "major",
        extension: "7",
      },
      {
        mode: "educational",
        allowedQualities: ["minor"],
      },
    );

    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("quality");
  });
});
