export const NOTE_NAMES_SHARP = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export const NOTE_NAMES_FLAT = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type AccidentalPreference = "sharp" | "flat";
export type NoteLetter = "C" | "D" | "E" | "F" | "G" | "A" | "B";

export interface NoteSpelling {
  readonly letter: NoteLetter;
  readonly accidental: -2 | -1 | 0 | 1 | 2;
}

const LETTER_TO_NATURAL_PITCH_CLASS = new Map<NoteLetter, PitchClass>([
  ["C", 0],
  ["D", 2],
  ["E", 4],
  ["F", 5],
  ["G", 7],
  ["A", 9],
  ["B", 11],
]);

/**
 * Represents a musical note as a pitch class plus an optional octave.
 * It deliberately contains no MIDI-device behavior, so any instrument input
 * can reuse the same theory model.
 */
export class Note {
  readonly pitchClass: PitchClass;
  readonly octave?: number;
  readonly spelling?: NoteSpelling;

  private constructor(pitchClass: PitchClass, octave?: number, spelling?: NoteSpelling) {
    this.pitchClass = pitchClass;
    this.octave = octave;
    this.spelling = spelling;
  }

  static fromPitchClass(pitchClass: number, octave?: number): Note {
    return new Note(normalizePitchClass(pitchClass), octave);
  }

  static fromSpelling(spelling: NoteSpelling, octave?: number): Note {
    const naturalPitchClass = LETTER_TO_NATURAL_PITCH_CLASS.get(spelling.letter);

    if (naturalPitchClass === undefined) {
      throw new Error(`Invalid note letter: ${spelling.letter}`);
    }

    return new Note(
      normalizePitchClass(naturalPitchClass + spelling.accidental),
      octave,
      spelling,
    );
  }

  static fromMidiNumber(midiNumber: number): Note {
    if (!Number.isInteger(midiNumber) || midiNumber < 0 || midiNumber > 127) {
      throw new RangeError("MIDI note number must be an integer between 0 and 127.");
    }

    return new Note(normalizePitchClass(midiNumber), Math.floor(midiNumber / 12) - 1);
  }

  static parse(value: string): Note {
    const match = value.trim().match(/^([A-Ga-g])([#b]{0,2})(-?\d+)?$/);

    if (!match) {
      throw new Error(`Invalid note name: ${value}`);
    }

    const [, letter, accidental, octave] = match;
    const spelling = {
      letter: letter.toUpperCase() as NoteLetter,
      accidental: accidentalToNumber(accidental),
    };
    const pitchClass = pitchClassForSpelling(spelling);

    if (pitchClass === undefined) {
      throw new Error(`Invalid note name: ${value}`);
    }

    return new Note(pitchClass, octave === undefined ? undefined : Number(octave), spelling);
  }

  toMidiNumber(): number {
    if (this.octave === undefined) {
      throw new Error("Cannot convert note to MIDI number without an octave.");
    }

    const midiNumber = (this.octave + 1) * 12 + this.pitchClass;

    if (midiNumber < 0 || midiNumber > 127) {
      throw new RangeError("Note is outside the valid MIDI note range.");
    }

    return midiNumber;
  }

  transpose(semitones: number): Note {
    return new Note(normalizePitchClass(this.pitchClass + semitones), this.octave);
  }

  equals(other: Note): boolean {
    return this.pitchClass === other.pitchClass && this.octave === other.octave;
  }

  samePitchClass(other: Note): boolean {
    return this.pitchClass === other.pitchClass;
  }

  getName(preference: AccidentalPreference = "sharp"): string {
    return preference === "sharp"
      ? NOTE_NAMES_SHARP[this.pitchClass]
      : NOTE_NAMES_FLAT[this.pitchClass];
  }

  toString(preference: AccidentalPreference = "sharp"): string {
    if (this.spelling) {
      const accidental = accidentalToString(this.spelling.accidental);

      return `${this.spelling.letter}${accidental}${this.octave ?? ""}`;
    }

    return `${this.getName(preference)}${this.octave ?? ""}`;
  }
}

export function normalizePitchClass(value: number): PitchClass {
  return (((value % 12) + 12) % 12) as PitchClass;
}

function pitchClassForSpelling(spelling: NoteSpelling): PitchClass | undefined {
  const naturalPitchClass = LETTER_TO_NATURAL_PITCH_CLASS.get(spelling.letter);

  if (naturalPitchClass === undefined) {
    return undefined;
  }

  return normalizePitchClass(naturalPitchClass + spelling.accidental);
}

function accidentalToNumber(value: string): NoteSpelling["accidental"] {
  if (value === "##") {
    return 2;
  }

  if (value === "#") {
    return 1;
  }

  if (value === "bb") {
    return -2;
  }

  if (value === "b") {
    return -1;
  }

  return 0;
}

function accidentalToString(value: NoteSpelling["accidental"]): string {
  if (value === 2) {
    return "##";
  }

  if (value === 1) {
    return "#";
  }

  if (value === -2) {
    return "bb";
  }

  if (value === -1) {
    return "b";
  }

  return "";
}
