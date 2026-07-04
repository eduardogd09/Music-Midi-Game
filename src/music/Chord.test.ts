import { describe, expect, it } from "vitest";
import { Chord } from "./Chord";
import { Note } from "./Note";

const implementedSymbols = [
  ["C", "major", ["C", "E", "G"]],
  ["Cm", "minor", ["C", "Eb", "G"]],
  ["Cdim", "diminished", ["C", "Eb", "Gb"]],
  ["Caug", "augmented", ["C", "E", "G#"]],
  ["Csus2", "sus2", ["C", "D", "G"]],
  ["Csus4", "sus4", ["C", "F", "G"]],
  ["Cmaj7", "major7", ["C", "E", "G", "B"]],
  ["C7", "dominant7", ["C", "E", "G", "Bb"]],
  ["Cm7", "minor7", ["C", "Eb", "G", "Bb"]],
  ["Cm7b5", "halfDiminished", ["C", "Eb", "Gb", "Bb"]],
  ["Cdim7", "diminished7", ["C", "Eb", "Gb", "Bbb"]],
  ["Cadd9", "add9", ["C", "E", "G", "D"]],
  ["C6", "sixth", ["C", "E", "G", "A"]],
  ["Cm6", "minorSixth", ["C", "Eb", "G", "A"]],
  ["C9", "dominant9", ["C", "E", "G", "Bb", "D"]],
  ["C11", "dominant11", ["C", "E", "G", "Bb", "D", "F"]],
  ["C13", "dominant13", ["C", "E", "G", "Bb", "D", "F", "A"]],
] as const;

describe("Chord", () => {
  it.each(implementedSymbols)("builds %s from a symbol", (symbol, quality, expectedNotes) => {
    const chord = Chord.fromSymbol(symbol);

    expect(chord.quality).toBe(quality);
    expect(chord.toSymbol()).toBe(symbol);
    expect(chord.notes.map((note) => note.toString("flat"))).toEqual(expectedNotes);
    expect(chord.intervals.length).toBe(expectedNotes.length);
  });

  it("normalizes supported aliases", () => {
    expect(Chord.fromSymbol("Cmin").toSymbol()).toBe("Cm");
    expect(Chord.fromSymbol("C+").toSymbol()).toBe("Caug");
    expect(Chord.fromSymbol("CM7").toSymbol()).toBe("Cmaj7");
  });

  it("builds chords from independent theoretical components", () => {
    expect(
      Chord.fromComponents({
        root: { letter: "C", accidental: 0 },
        quality: "major",
        extension: "maj7",
      }).toSymbol(),
    ).toBe("Cmaj7");
    expect(
      Chord.fromComponents({
        root: { letter: "D", accidental: -1 },
        quality: "minor",
        extension: "7",
        alterations: ["b5"],
        bass: { letter: "F", accidental: -1 },
      }).toSymbol(),
    ).toBe("Dbm7b5/Fb");
  });

  it("detects root position triads", () => {
    const chord = Chord.identify(notes("C E G"));

    expect(chord.root.toString()).toBe("C");
    expect(chord.bass.toString()).toBe("C");
    expect(chord.inversion).toBe("root");
    expect(chord.toSymbol()).toBe("C");
  });

  it("detects inversions and preserves the observed bass", () => {
    const first = Chord.identify(notes("E G C"));
    const second = Chord.identify(notes("G C E"));

    expect(first.toSymbol()).toBe("C/E");
    expect(first.inversion).toBe("first");
    expect(second.toSymbol()).toBe("C/G");
    expect(second.inversion).toBe("second");
  });

  it("ignores octaves during recognition while using the lowest note as bass", () => {
    expect(Chord.identify(notes("C3 E3 G3")).toSymbol()).toBe("C");
    expect(Chord.identify(notes("C2 E5 G7")).toSymbol()).toBe("C");
    expect(Chord.identify(notes("C6 G1 E4")).toSymbol()).toBe("C/G");
  });

  it("ignores duplicated notes during recognition", () => {
    expect(Chord.identify(notes("C E G C")).toSymbol()).toBe("C");
    expect(Chord.identify(notes("C G E C G")).toSymbol()).toBe("C");
    expect(Chord.identify(notes("C E G C E G")).toSymbol()).toBe("C");
  });

  it("recognizes supported seventh and extended chords", () => {
    expect(Chord.identify(notes("C E G B")).toSymbol()).toBe("Cmaj7");
    expect(Chord.identify(notes("C E G Bb")).toSymbol()).toBe("C7");
    expect(Chord.identify(notes("C Eb G Bb")).toSymbol()).toBe("Cm7");
    expect(Chord.identify(notes("C Eb Gb Bb")).toSymbol()).toBe("Cm7b5");
    expect(Chord.identify(notes("C Eb Gb A")).toSymbol()).toBe("Cdim7");
    expect(Chord.identify(notes("C E G D")).toSymbol()).toBe("Cadd9");
    expect(Chord.identify(notes("C E G Bb D")).toSymbol()).toBe("C9");
  });

  it("preserves enharmonic spelling when possible", () => {
    const chord = Chord.identify(notes("Gb Bb Db"));

    expect(chord.toSymbol()).toBe("Gb");
    expect(chord.notes.map((note) => note.toString("flat"))).toEqual(["Gb", "Bb", "Db"]);
  });

  it("compares chords with and without inversion and enharmonic spelling", () => {
    const rootPosition = Chord.fromSymbol("C");
    const firstInversion = Chord.fromSymbol("C/E");
    const sharp = Chord.fromSymbol("F#");
    const flat = Chord.fromSymbol("Gb");

    expect(rootPosition.equals(firstInversion)).toBe(false);
    expect(rootPosition.equalsIgnoringInversion(firstInversion)).toBe(true);
    expect(sharp.equals(flat)).toBe(false);
    expect(sharp.equalsIgnoringEnharmonic(flat)).toBe(true);
  });

  it("checks containment", () => {
    const chord = Chord.fromSymbol("Cm7");

    expect(chord.contains(Note.parse("Eb"))).toBe(true);
    expect(chord.contains(Note.parse("E"))).toBe(false);
    expect(chord.containsPitchClass(Note.parse("Bb").pitchClass)).toBe(true);
  });

  it("serializes and deserializes chords", () => {
    const chord = Chord.fromSymbol("Cm7b5/Eb");
    const json = chord.toJSON();
    const restored = Chord.fromJSON(json);

    expect(json.symbol).toBe("Cm7b5/Eb");
    expect(json.intervals).toEqual(["P1", "m3", "d5", "m7"]);
    expect(restored.equals(chord)).toBe(true);
  });

  it("rejects invalid symbols and unknown note sets", () => {
    expect(() => Chord.fromSymbol("H7")).toThrow();
    expect(() => Chord.fromSymbol("Cfoo")).toThrow();
    expect(Chord.detect([])).toBeNull();
    expect(Chord.detect([Note.parse("C"), Note.parse("C")])).toBeNull();
    expect(Chord.detect(notes("C E"))).toBeNull();
  });
});

function notes(value: string): Note[] {
  return value.split(/\s+/).map((note) => Note.parse(note));
}
