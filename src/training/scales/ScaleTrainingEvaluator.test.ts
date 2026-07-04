import { describe, expect, it } from "vitest";
import { Scale } from "../../music/Scale";
import { ScaleTrainingEvaluator } from "./ScaleTrainingEvaluator";

describe("ScaleTrainingEvaluator", () => {
  it("builds a major ascending scale", () => {
    expect(target("C Major", "ascending").expectedNotes.map(String)).toEqual([
      "C4",
      "D4",
      "E4",
      "F4",
      "G4",
      "A4",
      "B4",
      "C5",
    ]);
  });

  it("builds a descending scale", () => {
    expect(target("C Major", "descending").expectedNotes.map(String)).toEqual([
      "C5",
      "B4",
      "A4",
      "G4",
      "F4",
      "E4",
      "D4",
      "C4",
    ]);
  });

  it("builds an ascending and descending scale without duplicating the top note", () => {
    expect(target("C Major", "ascending-descending").expectedNotes.map(String)).toEqual([
      "C4",
      "D4",
      "E4",
      "F4",
      "G4",
      "A4",
      "B4",
      "C5",
      "B4",
      "A4",
      "G4",
      "F4",
      "E4",
      "D4",
      "C4",
    ]);
  });

  it("preserves sharp spelling", () => {
    expect(target("D Major", "ascending").expectedNotes.map(String)).toEqual([
      "D4",
      "E4",
      "F#4",
      "G4",
      "A4",
      "B4",
      "C#5",
      "D5",
    ]);
  });

  it("preserves flat spelling", () => {
    expect(target("Bb Major", "ascending").expectedNotes.map(String)).toEqual([
      "Bb4",
      "C5",
      "D5",
      "Eb5",
      "F5",
      "G5",
      "A5",
      "Bb5",
    ]);
  });

  it("builds natural minor", () => {
    expect(target("A Natural Minor", "ascending").expectedNotes.map(String)).toEqual([
      "A4",
      "B4",
      "C5",
      "D5",
      "E5",
      "F5",
      "G5",
      "A5",
    ]);
  });

  it("builds harmonic minor", () => {
    expect(target("A Harmonic Minor", "ascending").expectedNotes.map(String)).toEqual([
      "A4",
      "B4",
      "C5",
      "D5",
      "E5",
      "F5",
      "G#5",
      "A5",
    ]);
  });
});

function target(symbol: string, direction: "ascending" | "descending" | "ascending-descending") {
  return new ScaleTrainingEvaluator().createTarget({
    scale: Scale.fromSymbol(symbol),
    startOctave: 4,
    octaves: 1,
    direction,
  });
}
