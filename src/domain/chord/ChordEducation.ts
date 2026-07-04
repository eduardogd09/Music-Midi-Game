import {
  ChordAlteration,
  ChordBaseQuality,
  ChordExtension,
} from "../../music/Chord";
import { NoteLetter, NoteSpelling } from "../../music/Note";

export type EducationLevel = "beginner" | "intermediate" | "advanced";
export type DomainAccidental = "double-flat" | "flat" | "natural" | "sharp" | "double-sharp";

export interface DomainOption<T extends string> {
  readonly label: string;
  readonly value: T;
}

export const NOTE_LETTERS: readonly NoteLetter[] = ["C", "D", "E", "F", "G", "A", "B"];

const ACCIDENTALS: Record<DomainAccidental, DomainOption<DomainAccidental>> = {
  "double-flat": { label: "bb", value: "double-flat" },
  flat: { label: "b", value: "flat" },
  natural: { label: "natural", value: "natural" },
  sharp: { label: "#", value: "sharp" },
  "double-sharp": { label: "##", value: "double-sharp" },
};

export class ChordEducation {
  getAvailableAccidentals(level: EducationLevel): readonly DomainOption<DomainAccidental>[] {
    if (level === "advanced") {
      return [
        ACCIDENTALS["double-flat"],
        ACCIDENTALS.flat,
        ACCIDENTALS.natural,
        ACCIDENTALS.sharp,
        ACCIDENTALS["double-sharp"],
      ];
    }

    return [ACCIDENTALS.flat, ACCIDENTALS.natural, ACCIDENTALS.sharp];
  }

  getAvailableChordQualities(level: EducationLevel): readonly DomainOption<ChordBaseQuality>[] {
    const beginner = [
      { label: "Major", value: "major" },
      { label: "Minor", value: "minor" },
    ] as const;

    if (level === "beginner") {
      return beginner;
    }

    const intermediate = [
      ...beginner,
      { label: "Diminished", value: "diminished" },
      { label: "Augmented", value: "augmented" },
      { label: "Sus2", value: "sus2" },
      { label: "Sus4", value: "sus4" },
    ] as const;

    return intermediate;
  }

  getAvailableExtensions(level: EducationLevel): readonly DomainOption<ChordExtension>[] {
    const basic = [{ label: "None", value: "none" }] as const;

    if (level === "beginner") {
      return basic;
    }

    const intermediate = [
      ...basic,
      { label: "6", value: "6" },
      { label: "7", value: "7" },
      { label: "Maj7", value: "maj7" },
      { label: "Add9", value: "add9" },
    ] as const;

    if (level === "intermediate") {
      return intermediate;
    }

    return [
      ...intermediate,
      { label: "Dim7", value: "dim7" },
      { label: "9", value: "9" },
      { label: "11", value: "11" },
      { label: "13", value: "13" },
    ];
  }

  getAvailableAlterations(level: EducationLevel): readonly DomainOption<"none" | ChordAlteration>[] {
    if (level === "advanced") {
      return [
        { label: "None", value: "none" },
        { label: "b5", value: "b5" },
      ];
    }

    return [{ label: "None", value: "none" }];
  }
}

export function accidentalToSpellingValue(accidental: DomainAccidental): NoteSpelling["accidental"] {
  return {
    "double-flat": -2,
    flat: -1,
    natural: 0,
    sharp: 1,
    "double-sharp": 2,
  }[accidental] as NoteSpelling["accidental"];
}
