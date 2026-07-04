import { Chord } from "./Chord";
import { Key } from "./Key";
import { Note } from "./Note";

export type HarmonicFunction =
  | "tonic"
  | "dominant"
  | "subdominant"
  | "predominant"
  | "mediant"
  | "submediant"
  | "leadingTone"
  | "chromatic"
  | "unknown";

export type AnalysisConfidence = "high" | "medium" | "low";

export interface SecondaryDominantAnalysis {
  readonly targetDegree: string;
  readonly targetChord?: Chord;
  readonly romanNumeral: string;
  readonly expectedResolution?: Note;
}

export interface ModalBorrowingAnalysis {
  readonly source: "parallelMinor" | "parallelMajor";
  readonly borrowedDegree: string;
  readonly description: string;
}

export interface AnalysisAlternative {
  readonly romanNumeral: string;
  readonly harmonicFunction: HarmonicFunction;
  readonly confidence: AnalysisConfidence;
  readonly reason: string;
}

export interface ChordAnalysis {
  readonly chord: Chord;
  readonly key: Key;
  readonly degree: string | null;
  readonly romanNumeral: string | null;
  readonly isDiatonic: boolean;
  readonly harmonicFunction: HarmonicFunction;
  readonly expectedResolution?: Note;
  readonly confidence: AnalysisConfidence;
  readonly notes: readonly Note[];
  readonly secondaryDominant?: SecondaryDominantAnalysis;
  readonly modalBorrowing?: ModalBorrowingAnalysis;
  readonly primaryAnalysis: AnalysisAlternative;
  readonly alternatives: readonly AnalysisAlternative[];
}

export interface NotesAnalysis {
  readonly notes: readonly Note[];
  readonly pitchClasses: readonly number[];
  readonly detectedChord: Chord | null;
  readonly chordAnalysis: ChordAnalysis | null;
}

const MAJOR_FUNCTIONS = new Map<string, HarmonicFunction>([
  ["I", "tonic"],
  ["II", "predominant"],
  ["III", "mediant"],
  ["IV", "subdominant"],
  ["V", "dominant"],
  ["VI", "submediant"],
  ["VII", "leadingTone"],
]);

const MINOR_FUNCTIONS = new Map<string, HarmonicFunction>([
  ["I", "tonic"],
  ["II", "predominant"],
  ["III", "mediant"],
  ["IV", "subdominant"],
  ["V", "dominant"],
  ["VI", "submediant"],
  ["VII", "leadingTone"],
]);

const SECONDARY_DOMINANT_TARGETS = [
  { targetDegree: "V", targetRoman: "V", targetIndex: 5 },
  { targetDegree: "II", targetRoman: "ii", targetIndex: 2 },
  { targetDegree: "VI", targetRoman: "vi", targetIndex: 6 },
  { targetDegree: "III", targetRoman: "iii", targetIndex: 3 },
  { targetDegree: "IV", targetRoman: "IV", targetIndex: 4 },
] as const;

const MAJOR_MODAL_BORROWINGS = [
  { offset: 10, quality: "major", borrowedDegree: "bVII", description: "borrowed from parallel minor" },
  { offset: 8, quality: "major", borrowedDegree: "bVI", description: "borrowed from parallel minor" },
  { offset: 5, quality: "minor", borrowedDegree: "iv", description: "borrowed from parallel minor" },
  { offset: 7, quality: "minor", borrowedDegree: "v", description: "borrowed from parallel minor" },
  { offset: 3, quality: "major", borrowedDegree: "bIII", description: "borrowed from parallel minor" },
] as const;

export class AnalysisEngine {
  analyzeChord(chord: Chord, key: Key): ChordAnalysis {
    const diatonic = analyzeDiatonic(chord, key);

    if (diatonic) {
      return buildChordAnalysis(chord, key, {
        degree: diatonic.degree,
        romanNumeral: diatonic.romanNumeral,
        isDiatonic: true,
        harmonicFunction: diatonic.harmonicFunction,
        expectedResolution: diatonic.harmonicFunction === "dominant" ? key.tonic() : undefined,
        confidence: "high",
        alternatives: [],
      });
    }

    const minorDominant = analyzeMinorDominant(chord, key);

    if (minorDominant) {
      return buildChordAnalysis(chord, key, {
        degree: "V",
        romanNumeral: chord.quality === "dominant7" ? "V7" : "V",
        isDiatonic: false,
        harmonicFunction: "dominant",
        expectedResolution: key.tonic(),
        confidence: "medium",
        alternatives: [],
      });
    }

    const secondaryDominant = analyzeSecondaryDominant(chord, key);

    if (secondaryDominant) {
      return buildChordAnalysis(chord, key, {
        degree: secondaryDominant.romanNumeral,
        romanNumeral: secondaryDominant.romanNumeral,
        isDiatonic: false,
        harmonicFunction: "dominant",
        expectedResolution: secondaryDominant.expectedResolution,
        confidence: "medium",
        secondaryDominant,
        alternatives: [
          {
            romanNumeral: "chromatic",
            harmonicFunction: "chromatic",
            confidence: "low",
            reason: "Could also be treated as a chromatic dominant sonority.",
          },
        ],
      });
    }

    const modalBorrowing = analyzeModalBorrowing(chord, key);

    if (modalBorrowing) {
      return buildChordAnalysis(chord, key, {
        degree: modalBorrowing.borrowedDegree,
        romanNumeral: modalBorrowing.borrowedDegree,
        isDiatonic: false,
        harmonicFunction: borrowedFunction(modalBorrowing.borrowedDegree),
        confidence: "medium",
        modalBorrowing,
        alternatives: [
          {
            romanNumeral: "chromatic",
            harmonicFunction: "chromatic",
            confidence: "low",
            reason: "Borrowed chord can also be viewed as chromatic color without functional assignment.",
          },
        ],
      });
    }

    return buildChordAnalysis(chord, key, {
      degree: null,
      romanNumeral: null,
      isDiatonic: false,
      harmonicFunction: "chromatic",
      confidence: "low",
      alternatives: [
        {
          romanNumeral: "unknown",
          harmonicFunction: "unknown",
          confidence: "low",
          reason: "No supported tonal interpretation was found.",
        },
      ],
    });
  }

  analyzeNotes(notes: readonly Note[], key: Key): NotesAnalysis {
    const detectedChord = Chord.detect(notes);

    return {
      notes: [...notes],
      pitchClasses: [...new Set(notes.map((note) => note.pitchClass))].sort((a, b) => a - b),
      detectedChord,
      chordAnalysis: detectedChord ? this.analyzeChord(detectedChord, key) : null,
    };
  }
}

function analyzeDiatonic(chord: Chord, key: Key):
  | {
      readonly degree: string;
      readonly romanNumeral: string;
      readonly harmonicFunction: HarmonicFunction;
    }
  | null {
  if (!key.isDiatonic(chord)) {
    return null;
  }

  const degree = key.degreeOf(chord.root);

  if (!degree) {
    return null;
  }

  return {
    degree,
    romanNumeral: romanNumeralFor(chord, degree),
    harmonicFunction: harmonicFunctionFor(key, degree),
  };
}

function analyzeMinorDominant(chord: Chord, key: Key): boolean {
  return (
    key.mode === "minor" &&
    (chord.quality === "dominant7" || chord.quality === "major") &&
    key.degreeOf(chord.root) === "V"
  );
}

function analyzeSecondaryDominant(chord: Chord, key: Key): SecondaryDominantAnalysis | null {
  if (chord.quality !== "dominant7" && chord.quality !== "major") {
    return null;
  }

  for (const target of SECONDARY_DOMINANT_TARGETS) {
    const targetNote = key.scale.noteAtDegree(target.targetIndex);
    const dominantPitchClass = (targetNote.pitchClass + 7) % 12;

    if (chord.root.pitchClass === dominantPitchClass) {
      return {
        targetDegree: target.targetDegree,
        romanNumeral: `V${chord.quality === "dominant7" ? "7" : ""}/${target.targetRoman}`,
        expectedResolution: targetNote,
      };
    }
  }

  return null;
}

function analyzeModalBorrowing(chord: Chord, key: Key): ModalBorrowingAnalysis | null {
  if (key.mode !== "major") {
    return null;
  }

  const offset = (chord.root.pitchClass - key.tonic().pitchClass + 12) % 12;
  const borrowing = MAJOR_MODAL_BORROWINGS.find(
    (candidate) => candidate.offset === offset && candidate.quality === chord.quality,
  );

  if (!borrowing) {
    return null;
  }

  return {
    source: "parallelMinor",
    borrowedDegree: borrowing.borrowedDegree,
    description: borrowing.description,
  };
}

function buildChordAnalysis(
  chord: Chord,
  key: Key,
  details: {
    readonly degree: string | null;
    readonly romanNumeral: string | null;
    readonly isDiatonic: boolean;
    readonly harmonicFunction: HarmonicFunction;
    readonly expectedResolution?: Note;
    readonly confidence: AnalysisConfidence;
    readonly secondaryDominant?: SecondaryDominantAnalysis;
    readonly modalBorrowing?: ModalBorrowingAnalysis;
    readonly alternatives?: readonly AnalysisAlternative[];
  },
): ChordAnalysis {
  const primaryAnalysis: AnalysisAlternative = {
    romanNumeral: details.romanNumeral ?? "unknown",
    harmonicFunction: details.harmonicFunction,
    confidence: details.confidence,
    reason: details.isDiatonic ? "Diatonic chord in the active key." : "Best available tonal interpretation.",
  };

  return {
    chord,
    key,
    degree: details.degree,
    romanNumeral: details.romanNumeral,
    isDiatonic: details.isDiatonic,
    harmonicFunction: details.harmonicFunction,
    expectedResolution: details.expectedResolution,
    confidence: details.confidence,
    notes: chord.notes,
    secondaryDominant: details.secondaryDominant,
    modalBorrowing: details.modalBorrowing,
    primaryAnalysis,
    alternatives: details.alternatives ?? [],
  };
}

function romanNumeralFor(chord: Chord, degree: string): string {
  const base = chord.quality === "minor" || chord.quality === "minor7" ? degree.toLowerCase() : degree;

  if (chord.quality === "diminished") {
    return `${degree.toLowerCase()}°`;
  }

  if (chord.quality === "halfDiminished") {
    return `${degree.toLowerCase()}ø7`;
  }

  if (chord.quality === "diminished7") {
    return `${degree.toLowerCase()}°7`;
  }

  if (chord.quality === "major7") {
    return `${base}maj7`;
  }

  if (chord.quality === "dominant7" || chord.quality === "minor7") {
    return `${base}7`;
  }

  return base;
}

function harmonicFunctionFor(key: Key, degree: string): HarmonicFunction {
  const normalized = degree.replace(/[^IVX]/g, "");

  return (key.mode === "major" ? MAJOR_FUNCTIONS : MINOR_FUNCTIONS).get(normalized) ?? "unknown";
}

function borrowedFunction(degree: string): HarmonicFunction {
  if (degree === "iv") {
    return "subdominant";
  }

  if (degree === "v") {
    return "dominant";
  }

  if (degree === "bVI") {
    return "submediant";
  }

  if (degree === "bVII") {
    return "subdominant";
  }

  if (degree === "bIII") {
    return "mediant";
  }

  return "chromatic";
}
