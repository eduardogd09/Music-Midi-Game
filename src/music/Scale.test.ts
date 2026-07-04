import { describe, expect, it } from "vitest";
import { Chord } from "./Chord";
import { Scale } from "./Scale";
import { Note } from "./Note";

describe("Scale", () => {
  it("builds required scale types from symbols", () => {
    expect(Scale.fromSymbol("C Major").notes.map(String)).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(Scale.fromSymbol("A Natural Minor").notes.map(String)).toEqual(["A", "B", "C", "D", "E", "F", "G"]);
    expect(Scale.fromSymbol("E Harmonic Minor").notes.map(String)).toEqual(["E", "F#", "G", "A", "B", "C", "D#"]);
    expect(Scale.fromSymbol("D Melodic Minor").notes.map(String)).toEqual(["D", "E", "F", "G", "A", "B", "C#"]);
  });

  it("preserves theoretically correct spelling for flat and sharp keys", () => {
    expect(Scale.fromSymbol("Gb Major").notes.map(String)).toEqual(["Gb", "Ab", "Bb", "Cb", "Db", "Eb", "F"]);
    expect(Scale.fromSymbol("F# Major").notes.map(String)).toEqual(["F#", "G#", "A#", "B", "C#", "D#", "E#"]);
  });

  it("builds scales from custom patterns", () => {
    const scale = Scale.fromPattern(Note.parse("C"), [2, 2, 1, 2, 2, 2, 1]);

    expect(scale.name).toBe("custom");
    expect(scale.notes.map(String)).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
  });

  it("builds scales from independent root components", () => {
    const scale = Scale.fromComponents({
      root: { letter: "E", accidental: -1 },
      name: "major",
    });

    expect(scale.toString()).toBe("Eb Major");
    expect(scale.notes.map(String)).toEqual(["Eb", "F", "G", "Ab", "Bb", "C", "D"]);
  });

  it("exposes degree, noteAtDegree, and degreeOf", () => {
    const scale = Scale.fromSymbol("C Major");

    expect(scale.degree("IV").note.toString()).toBe("F");
    expect(scale.noteAtDegree(5).toString()).toBe("G");
    expect(scale.degreeOf(Note.parse("E"))?.roman).toBe("III");
    expect(scale.degreeOf(Note.parse("F#"))).toBeNull();
  });

  it("exposes interval and step structures", () => {
    const scale = Scale.fromSymbol("C Major");

    expect(scale.stepLabels()).toEqual(["T", "T", "ST", "T", "T", "T", "ST"]);
    expect(scale.intervals.map((interval) => interval.toShortName())).toEqual([
      "P1",
      "M2",
      "M3",
      "P4",
      "P5",
      "M6",
      "M7",
    ]);
  });

  it("builds diatonic triads and seventh chords using Chord", () => {
    const scale = Scale.fromSymbol("C Major");

    expect(scale.buildTriads().map((chord) => chord.toSymbol())).toEqual([
      "C",
      "Dm",
      "Em",
      "F",
      "G",
      "Am",
      "Bdim",
    ]);
    expect(scale.buildSeventhChords().map((chord) => chord.toSymbol())).toEqual([
      "Cmaj7",
      "Dm7",
      "Em7",
      "Fmaj7",
      "G7",
      "Am7",
      "Bm7b5",
    ]);
  });

  it("checks scale and chord membership", () => {
    const scale = Scale.fromSymbol("C Major");

    expect(scale.contains(Note.parse("E"))).toBe(true);
    expect(scale.contains(Note.parse("Eb"))).toBe(false);
    expect(scale.containsChord(Chord.fromSymbol("Dm7"))).toBe(true);
    expect(scale.containsChord(Chord.fromSymbol("D7"))).toBe(false);
  });

  it("compares scales by spelling, enharmonic root, and pitch collection", () => {
    const fSharpMajor = Scale.fromSymbol("F# Major");
    const gFlatMajor = Scale.fromSymbol("Gb Major");
    const cMajor = Scale.fromSymbol("C Major");

    expect(fSharpMajor.equals(gFlatMajor)).toBe(false);
    expect(fSharpMajor.equalsIgnoringEnharmonic(gFlatMajor)).toBe(true);
    expect(fSharpMajor.samePitchCollection(gFlatMajor)).toBe(true);
    expect(cMajor.samePitchCollection(gFlatMajor)).toBe(false);
  });

  it("serializes and deserializes", () => {
    const scale = Scale.fromSymbol("E Harmonic Minor");
    const restored = Scale.fromJSON(scale.toJSON());

    expect(restored.equals(scale)).toBe(true);
    expect(restored.notes.map(String)).toEqual(scale.notes.map(String));
  });

  it("rejects invalid scale input", () => {
    expect(() => Scale.fromSymbol("C Unknown")).toThrow();
    expect(() => Scale.fromSymbol("Major")).toThrow();
    expect(() => Scale.fromPattern(Note.parse("C"), [2, 2, 1])).toThrow();
    expect(() => Scale.fromPattern(Note.parse("C"), [2, 2, 2, 2, 2, 2, 2])).toThrow();
  });
});
