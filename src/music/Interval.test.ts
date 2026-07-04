import { describe, expect, it } from "vitest";
import { Interval } from "./Interval";
import { Note } from "./Note";

describe("Interval", () => {
  it("parses short interval names", () => {
    expect(Interval.parse("m3").quality).toBe("minor");
    expect(Interval.parse("M3").semitones).toBe(4);
    expect(Interval.parse("P5").semitones).toBe(7);
    expect(Interval.parse("A4").semitones).toBe(6);
    expect(Interval.parse("d5").semitones).toBe(6);
  });

  it("parses full names in English and Portuguese", () => {
    expect(Interval.parse("minor third").toShortName()).toBe("m3");
    expect(Interval.parse("perfect fifth").toShortName()).toBe("P5");
    expect(Interval.parse("terca menor").toShortName()).toBe("m3");
    expect(Interval.parse("quinta perfeita").toShortName()).toBe("P5");
    expect(Interval.parse("quarta aumentada").toShortName()).toBe("A4");
  });

  it("formats short and full names", () => {
    const interval = Interval.parse("m3");

    expect(interval.toShortName()).toBe("m3");
    expect(interval.toName("en")).toBe("minor third");
    expect(interval.toName("pt")).toBe("terca menor");
  });

  it("keeps enharmonic intervals theoretically distinct", () => {
    const augmentedFourth = Interval.parse("A4");
    const diminishedFifth = Interval.parse("d5");

    expect(augmentedFourth.semitones).toBe(diminishedFifth.semitones);
    expect(augmentedFourth.hasSameSemitones(diminishedFifth)).toBe(true);
    expect(augmentedFourth.equals(diminishedFifth)).toBe(false);
  });

  it("calculates intervals between spelled notes", () => {
    expect(Interval.between(Note.parse("C"), Note.parse("E")).toShortName()).toBe("M3");
    expect(Interval.between(Note.parse("C"), Note.parse("Eb")).toShortName()).toBe("m3");
    expect(Interval.between(Note.parse("C"), Note.parse("F#")).toShortName()).toBe("A4");
    expect(Interval.between(Note.parse("C"), Note.parse("Gb")).toShortName()).toBe("d5");
  });

  it("calculates compound intervals when octaves are available", () => {
    expect(Interval.between(Note.parse("C4"), Note.parse("E5")).toShortName()).toBe("M10");
    expect(Interval.between(Note.parse("C4"), Note.parse("C5")).toShortName()).toBe("P8");
  });

  it("falls back to canonical chromatic intervals without spelling", () => {
    const from = Note.fromPitchClass(0);
    const to = Note.fromPitchClass(6);

    expect(Interval.between(from, to).toShortName()).toBe("A4");
  });

  it("transposes notes while preserving theoretical spelling", () => {
    expect(Interval.parse("m3").transpose(Note.parse("C4")).toString("flat")).toBe("Eb4");
    expect(Interval.parse("A4").transpose(Note.parse("C")).toString()).toBe("F#");
    expect(Interval.parse("d5").transpose(Note.parse("C")).toString("flat")).toBe("Gb");
  });

  it("inverts intervals", () => {
    expect(Interval.parse("m3").invert().toShortName()).toBe("M6");
    expect(Interval.parse("M3").invert().toShortName()).toBe("m6");
    expect(Interval.parse("P5").invert().toShortName()).toBe("P4");
    expect(Interval.parse("A4").invert().toShortName()).toBe("d5");
  });

  it("compares by semitone distance", () => {
    const minorThird = Interval.parse("m3");
    const majorThird = Interval.parse("M3");

    expect(minorThird.compareSemitones(majorThird)).toBeLessThan(0);
    expect(majorThird.compareSemitones(minorThird)).toBeGreaterThan(0);
  });

  it("rejects invalid qualities for interval families", () => {
    expect(() => Interval.parse("M5")).toThrow();
    expect(() => Interval.parse("P3")).toThrow();
  });
});
