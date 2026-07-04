import { describe, expect, it } from "vitest";
import { Chord } from "./Chord";
import { Key, pitchClassDistance } from "./Key";
import { Note } from "./Note";

describe("Key", () => {
  it("builds major and minor keys", () => {
    expect(Key.fromName("C Major").scale.notes.map(String)).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    expect(Key.fromName("F# Minor").scale.notes.map(String)).toEqual(["F#", "G#", "A", "B", "C#", "D", "E"]);
  });

  it("builds keys from independent tonic components", () => {
    const key = Key.fromComponents({
      tonic: { letter: "E", accidental: -1 },
      mode: "major",
    });

    expect(key.name).toBe("Eb Major");
    expect(key.keySignature.accidentals.map(String)).toEqual(["Bb", "Eb", "Ab"]);
  });

  it("exposes tonal functions", () => {
    const key = Key.fromName("C Major");

    expect(key.tonic().toString()).toBe("C");
    expect(key.dominant().toString()).toBe("G");
    expect(key.subdominant().toString()).toBe("F");
    expect(key.leadingTone().toString()).toBe("B");
    expect(key.mediantNote.toString()).toBe("E");
    expect(key.submediantNote.toString()).toBe("A");
    expect(key.supertonicNote.toString()).toBe("D");
  });

  it("builds key signatures", () => {
    expect(Key.fromName("C Major").keySignature.accidentalCount).toBe(0);
    expect(Key.fromName("G Major").keySignature.accidentals.map(String)).toEqual(["F#"]);
    expect(Key.fromName("Eb Major").keySignature.accidentals.map(String)).toEqual(["Bb", "Eb", "Ab"]);
    expect(Key.fromName("F# Minor").keySignature.accidentals.map(String)).toEqual(["F#", "C#", "G#"]);
  });

  it("finds relative and parallel keys", () => {
    const cMajor = Key.fromName("C Major");
    const aMinor = Key.fromName("A Minor");

    expect(cMajor.relativeMinor().name).toBe("A Minor");
    expect(aMinor.relativeMajor().name).toBe("C Major");
    expect(cMajor.parallelMinor().name).toBe("C Minor");
    expect(aMinor.parallelMajor().name).toBe("A Major");
  });

  it("resolves note and chord degrees", () => {
    const key = Key.fromName("C Major");

    expect(key.degreeOf(Note.parse("E"))).toBe("III");
    expect(key.degreeOf(Note.parse("F#"))).toBeNull();
    expect(key.degreeOfChord(Chord.fromSymbol("Em"))).toBe("III");
    expect(key.degreeOfChord(Chord.fromSymbol("Cmaj7"))).toBe("Imaj7");
    expect(key.degreeOfChord(Chord.fromSymbol("G7"))).toBe("V7");
  });

  it("returns diatonic triads and seventh chords", () => {
    const key = Key.fromName("C Major");

    expect(key.diatonicTriads().map((chord) => chord.toSymbol())).toEqual([
      "C",
      "Dm",
      "Em",
      "F",
      "G",
      "Am",
      "Bdim",
    ]);
    expect(key.diatonicSeventhChords().map((chord) => chord.toSymbol())).toEqual([
      "Cmaj7",
      "Dm7",
      "Em7",
      "Fmaj7",
      "G7",
      "Am7",
      "Bm7b5",
    ]);
  });

  it("checks membership and diatonic chords", () => {
    const key = Key.fromName("C Major");

    expect(key.contains(Note.parse("B"))).toBe(true);
    expect(key.contains(Note.parse("Bb"))).toBe(false);
    expect(key.containsChord(Chord.fromSymbol("Am7"))).toBe(true);
    expect(key.isDiatonic(Chord.fromSymbol("A7"))).toBe(false);
  });

  it("computes simple tonal relationships", () => {
    const cMajor = Key.fromName("C Major");
    const gMajor = Key.fromName("G Major");
    const dMajor = Key.fromName("D Major");
    const fSharpMajor = Key.fromName("F# Major");

    expect(cMajor.circleOfFifthsDistance(gMajor)).toBe(1);
    expect(cMajor.isCloselyRelated(gMajor)).toBe(true);
    expect(cMajor.modulatesEasilyTo(dMajor)).toBe(true);
    expect(cMajor.modulatesEasilyTo(fSharpMajor)).toBe(false);
  });

  it("serializes and deserializes", () => {
    const key = Key.fromName("Eb Major");
    const restored = Key.fromJSON(key.toJSON());

    expect(restored.name).toBe(key.name);
    expect(restored.keySignature.accidentals.map(String)).toEqual(["Bb", "Eb", "Ab"]);
  });

  it("rejects invalid keys and exposes pitch class distance utility", () => {
    expect(() => Key.fromName("H Major")).toThrow();
    expect(() => Key.fromName("C Dorian")).toThrow();
    expect(pitchClassDistance(Note.parse("C"), Note.parse("G"))).toBe(7);
  });
});
