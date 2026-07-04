import { describe, expect, it } from "vitest";
import { Chord } from "../music/Chord";
import { Note } from "../music/Note";
import { ChordTrainingEvaluator } from "./ChordTrainingEvaluator";

describe("ChordTrainingEvaluator", () => {
  const evaluator = new ChordTrainingEvaluator();

  it("accepts a chord in root position", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("C4 E4 G4"));

    expect(result.isCorrect).toBe(true);
    expect(result.detectedChord?.toSymbol()).toBe("C");
  });

  it("accepts first inversion", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("E3 G3 C4"));

    expect(result.isCorrect).toBe(true);
    expect(result.detectedChord?.toSymbol()).toBe("C/E");
    expect(result.inversion).toBe("first");
  });

  it("accepts second inversion", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("G3 C4 E4"));

    expect(result.isCorrect).toBe(true);
    expect(result.detectedChord?.toSymbol()).toBe("C/G");
    expect(result.inversion).toBe("second");
  });

  it("ignores octaves", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("C2 E5 G7"));

    expect(result.isCorrect).toBe(true);
  });

  it("ignores duplicated pitch classes", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("C4 E4 G4 C5"));

    expect(result.isCorrect).toBe(true);
    expect(result.ignoredDuplicateCount).toBe(1);
  });

  it("reports missing notes", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("C4 E4"));

    expect(result.isCorrect).toBe(false);
    expect(result.missingPitchClasses).toEqual([7]);
    expect(result.extraPitchClasses).toEqual([]);
  });

  it("reports extra notes", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("C4 E4 G4 D5"));

    expect(result.isCorrect).toBe(false);
    expect(result.extraPitchClasses).toEqual([2]);
  });

  it("rejects a wrong chord", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), notes("D4 F#4 A4"));

    expect(result.isCorrect).toBe(false);
    expect(result.missingPitchClasses).toEqual([0, 4, 7]);
  });

  it("handles empty input", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("C"), []);

    expect(result.isCorrect).toBe(false);
    expect(result.detectedChord).toBeNull();
    expect(result.missingPitchClasses).toEqual([0, 4, 7]);
  });

  it("evaluates seventh chords", () => {
    const result = evaluator.evaluate(Chord.fromSymbol("Cmaj7"), notes("E4 G4 B4 C5"));

    expect(result.isCorrect).toBe(true);
    expect(result.detectedChord?.toSymbol()).toBe("Cmaj7/E");
  });
});

function notes(value: string): readonly Note[] {
  return value.split(" ").map((note) => Note.parse(note));
}
