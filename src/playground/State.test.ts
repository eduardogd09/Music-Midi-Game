import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS, createPlaygroundState, parseNotes } from "./State";
import { MusicWorkspace } from "../workspace/MusicWorkspace";

describe("Playground state", () => {
  it("parses note input without throwing into the UI", () => {
    expect(parseNotes("C E G").ok).toBe(true);
    expect(parseNotes("C H G")).toEqual({
      ok: false,
      error: "Invalid note name: H",
    });
  });

  it("detects chords and derived information from notes", () => {
    const state = createPlaygroundState(new MusicWorkspace({ ...DEFAULT_INPUTS, notesText: "E G C C" }));

    expect(state.detectedChord?.toSymbol()).toBe("C/E");
    expect(state.duplicateNoteCount).toBe(1);
    expect(state.pitchClasses).toEqual([0, 4, 7]);
    expect(state.detectedIntervals).toEqual(["P1", "M3", "P5"]);
  });

  it("finds compatible scales and keys through public engine APIs", () => {
    const state = createPlaygroundState(new MusicWorkspace({ ...DEFAULT_INPUTS, notesText: "C E G B" }));

    expect(state.compatibleScales.some((scale) => scale.toString() === "C Major")).toBe(true);
    expect(
      state.compatibleKeys.some(
        (analysis) => analysis.key.name === "C Major" && analysis.degree === "Imaj7" && analysis.diatonic,
      ),
    ).toBe(true);
    expect(
      state.compatibleKeys.some(
        (analysis) => analysis.key.name === "F Major" && analysis.degree === "Vmaj7" && !analysis.diatonic,
      ),
    ).toBe(true);
  });

  it("builds chord, scale, and key playground results", () => {
    const state = createPlaygroundState(new MusicWorkspace({
      notesText: "Gb Bb Db",
      educationLevel: "advanced",
      chordRootLetter: "C",
      chordAccidental: "natural",
      chordQuality: "major",
      chordExtension: "maj7",
      chordAlteration: "none",
      chordBassMode: "none",
      chordBassLetter: "C",
      chordBassAccidental: "natural",
      scaleRootLetter: "E",
      scaleAccidental: "flat",
      scaleType: "major",
      keyTonicLetter: "E",
      keyAccidental: "flat",
      keyMode: "major",
    }));

    expect(state.builtChord.ok && state.builtChord.value.toSymbol()).toBe("Cmaj7");
    expect(state.builtScale.ok && state.builtScale.value.notes.map(String)).toEqual([
      "Eb",
      "F",
      "G",
      "Ab",
      "Bb",
      "C",
      "D",
    ]);
    expect(state.builtKey.ok && state.builtKey.value.keySignature.accidentals.map(String)).toEqual([
      "Bb",
      "Eb",
      "Ab",
    ]);
  });
});
