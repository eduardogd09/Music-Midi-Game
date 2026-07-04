import { describe, expect, it } from "vitest";
import { AnalysisEngine } from "./Analysis";
import { Chord } from "./Chord";
import { Key } from "./Key";
import { Note } from "./Note";

describe("AnalysisEngine", () => {
  const engine = new AnalysisEngine();

  it("analyzes diatonic chords in major keys", () => {
    const key = Key.fromName("C Major");

    expect(engine.analyzeChord(Chord.fromSymbol("C"), key)).toMatchObject({
      degree: "I",
      romanNumeral: "I",
      isDiatonic: true,
      harmonicFunction: "tonic",
      confidence: "high",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("G7"), key)).toMatchObject({
      degree: "V",
      romanNumeral: "V7",
      isDiatonic: true,
      harmonicFunction: "dominant",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("G7"), key).expectedResolution?.toString()).toBe("C");
    expect(engine.analyzeChord(Chord.fromSymbol("F"), key)).toMatchObject({
      degree: "IV",
      harmonicFunction: "subdominant",
    });
  });

  it("analyzes diatonic chords in minor keys", () => {
    const key = Key.fromName("A Minor");

    expect(engine.analyzeChord(Chord.fromSymbol("Am"), key)).toMatchObject({
      romanNumeral: "i",
      harmonicFunction: "tonic",
      isDiatonic: true,
    });
    expect(engine.analyzeChord(Chord.fromSymbol("Dm"), key)).toMatchObject({
      romanNumeral: "iv",
      harmonicFunction: "subdominant",
      isDiatonic: true,
    });
    expect(engine.analyzeChord(Chord.fromSymbol("Bdim"), key)).toMatchObject({
      romanNumeral: "ii°",
      harmonicFunction: "predominant",
      isDiatonic: true,
    });
    expect(engine.analyzeChord(Chord.fromSymbol("E7"), key)).toMatchObject({
      romanNumeral: "V7",
      harmonicFunction: "dominant",
      isDiatonic: false,
      confidence: "medium",
    });
  });

  it("detects simple secondary dominants", () => {
    const key = Key.fromName("C Major");

    expect(engine.analyzeChord(Chord.fromSymbol("D7"), key).secondaryDominant).toMatchObject({
      romanNumeral: "V7/V",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("A7"), key).secondaryDominant).toMatchObject({
      romanNumeral: "V7/ii",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("E7"), key).secondaryDominant).toMatchObject({
      romanNumeral: "V7/vi",
    });
  });

  it("detects simple modal borrowing in major keys", () => {
    const key = Key.fromName("C Major");

    expect(engine.analyzeChord(Chord.fromSymbol("Fm"), key).modalBorrowing).toMatchObject({
      borrowedDegree: "iv",
      source: "parallelMinor",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("Bb"), key).modalBorrowing).toMatchObject({
      borrowedDegree: "bVII",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("Ab"), key).modalBorrowing).toMatchObject({
      borrowedDegree: "bVI",
    });
    expect(engine.analyzeChord(Chord.fromSymbol("Eb"), key).modalBorrowing).toMatchObject({
      borrowedDegree: "bIII",
    });
  });

  it("analyzes notes while preserving inversions and slash chords", () => {
    const analysis = engine.analyzeNotes([Note.parse("E"), Note.parse("G"), Note.parse("C")], Key.fromName("C Major"));

    expect(analysis.pitchClasses).toEqual([0, 4, 7]);
    expect(analysis.detectedChord?.toSymbol()).toBe("C/E");
    expect(analysis.chordAnalysis?.romanNumeral).toBe("I");
    expect(analysis.chordAnalysis?.chord.inversion).toBe("first");
  });

  it("returns chromatic or unknown interpretation for unsupported chords", () => {
    const analysis = engine.analyzeChord(Chord.fromSymbol("C#"), Key.fromName("C Major"));

    expect(analysis.isDiatonic).toBe(false);
    expect(analysis.harmonicFunction).toBe("chromatic");
    expect(analysis.confidence).toBe("low");
    expect(analysis.alternatives[0].harmonicFunction).toBe("unknown");
  });
});
