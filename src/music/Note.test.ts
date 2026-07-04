import { describe, expect, it } from "vitest";
import { Note, normalizePitchClass } from "./Note";

describe("Note", () => {
  it("normalizes pitch classes", () => {
    expect(normalizePitchClass(12)).toBe(0);
    expect(normalizePitchClass(-1)).toBe(11);
    expect(normalizePitchClass(25)).toBe(1);
  });

  it("parses natural, sharp, and flat note names", () => {
    expect(Note.parse("C").pitchClass).toBe(0);
    expect(Note.parse("C#").pitchClass).toBe(1);
    expect(Note.parse("Db").pitchClass).toBe(1);
    expect(Note.parse("Bb3").toString("flat")).toBe("Bb3");
  });

  it("converts between MIDI numbers and note names", () => {
    const middleC = Note.fromMidiNumber(60);

    expect(middleC.toString()).toBe("C4");
    expect(middleC.toMidiNumber()).toBe(60);
  });

  it("compares exact notes and pitch classes separately", () => {
    const c4 = Note.parse("C4");
    const c5 = Note.parse("C5");

    expect(c4.equals(c5)).toBe(false);
    expect(c4.samePitchClass(c5)).toBe(true);
  });

  it("rejects invalid MIDI values", () => {
    expect(() => Note.fromMidiNumber(-1)).toThrow(RangeError);
    expect(() => Note.fromMidiNumber(128)).toThrow(RangeError);
  });
});
