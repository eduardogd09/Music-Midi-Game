import { Chord } from "./Chord";
import { Note, NoteSpelling, PitchClass, normalizePitchClass } from "./Note";
import { Scale, ScaleDegree } from "./Scale";

export type KeyMode = "major" | "minor";

export interface KeySignature {
  readonly accidentalCount: number;
  readonly accidentals: readonly Note[];
}

export interface KeyJSON {
  readonly name: string;
  readonly mode: KeyMode;
  readonly tonic: string;
  readonly scale: ReturnType<Scale["toJSON"]>;
  readonly keySignature: {
    readonly accidentalCount: number;
    readonly accidentals: readonly string[];
  };
}

export interface KeyComponents {
  readonly tonic: NoteSpelling;
  readonly mode: KeyMode;
}

const SHARP_ORDER = ["F#", "C#", "G#", "D#", "A#", "E#", "B#"] as const;
const FLAT_ORDER = ["Bb", "Eb", "Ab", "Db", "Gb", "Cb", "Fb"] as const;
const MAJOR_KEY_SIGNATURES = new Map<string, number>([
  ["Cb", -7],
  ["Gb", -6],
  ["Db", -5],
  ["Ab", -4],
  ["Eb", -3],
  ["Bb", -2],
  ["F", -1],
  ["C", 0],
  ["G", 1],
  ["D", 2],
  ["A", 3],
  ["E", 4],
  ["B", 5],
  ["F#", 6],
  ["C#", 7],
]);
const MAJOR_CIRCLE = ["C", "G", "D", "A", "E", "B", "F#", "C#", "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"];
export class Key {
  readonly name: string;
  readonly mode: KeyMode;
  readonly scale: Scale;
  readonly keySignature: KeySignature;
  readonly degrees: readonly ScaleDegree[];
  readonly tonicNote: Note;
  readonly dominantNote: Note;
  readonly subdominantNote: Note;
  readonly leadingToneNote: Note;
  readonly mediantNote: Note;
  readonly submediantNote: Note;
  readonly supertonicNote: Note;

  private constructor(scale: Scale, mode: KeyMode) {
    this.scale = scale;
    this.mode = mode;
    this.name = `${scale.root.toString()} ${mode === "major" ? "Major" : "Minor"}`;
    this.keySignature = buildKeySignature(scale.root, mode);
    this.degrees = scale.degrees;
    this.tonicNote = scale.noteAtDegree("I");
    this.supertonicNote = scale.noteAtDegree("II");
    this.mediantNote = scale.noteAtDegree("III");
    this.subdominantNote = scale.noteAtDegree("IV");
    this.dominantNote = scale.noteAtDegree("V");
    this.submediantNote = scale.noteAtDegree("VI");
    this.leadingToneNote = scale.noteAtDegree("VII");
  }

  static fromName(name: string): Key {
    const match = name.trim().match(/^([A-Ga-g][#b]{0,2})\s+(major|minor)$/i);

    if (!match) {
      throw new Error(`Invalid key name: ${name}`);
    }

    const [, tonic, rawMode] = match;
    const mode = rawMode.toLowerCase() as KeyMode;
    const scaleName = mode === "major" ? "Major" : "Natural Minor";

    return new Key(Scale.fromSymbol(`${tonic} ${scaleName}`), mode);
  }

  static fromComponents(components: KeyComponents): Key {
    const scaleMode = components.mode === "major" ? "major" : "naturalMinor";

    return new Key(Scale.fromComponents({ root: components.tonic, name: scaleMode }), components.mode);
  }

  static fromJSON(json: KeyJSON): Key {
    return Key.fromName(`${json.tonic} ${json.mode}`);
  }

  tonic(): Note {
    return this.tonicNote;
  }

  dominant(): Note {
    return this.dominantNote;
  }

  subdominant(): Note {
    return this.subdominantNote;
  }

  leadingTone(): Note {
    return this.leadingToneNote;
  }

  relativeMajor(): Key {
    if (this.mode === "major") {
      return this;
    }

    return Key.fromName(`${this.scale.noteAtDegree("III").toString()} Major`);
  }

  relativeMinor(): Key {
    if (this.mode === "minor") {
      return this;
    }

    return Key.fromName(`${this.scale.noteAtDegree("VI").toString()} Minor`);
  }

  parallelMajor(): Key {
    return Key.fromName(`${this.tonic().toString()} Major`);
  }

  parallelMinor(): Key {
    return Key.fromName(`${this.tonic().toString()} Minor`);
  }

  degreeOf(note: Note): string | null {
    return this.scale.degreeOf(note)?.roman ?? null;
  }

  degreeOfChord(chord: Chord): string | null {
    const degree = this.degreeOf(chord.root);

    if (!degree) {
      return null;
    }

    return `${degree}${chordExtensionSuffix(chord)}`;
  }

  diatonicTriads(): readonly Chord[] {
    return this.scale.buildTriads();
  }

  diatonicSeventhChords(): readonly Chord[] {
    return this.scale.buildSeventhChords();
  }

  contains(note: Note): boolean {
    return this.scale.contains(note);
  }

  containsChord(chord: Chord): boolean {
    return this.scale.containsChord(chord);
  }

  isDiatonic(chord: Chord): boolean {
    return this.containsChord(chord);
  }

  circleOfFifthsDistance(other: Key): number {
    const left = circleIndex(this.majorReferenceName());
    const right = circleIndex(other.majorReferenceName());
    const direct = Math.abs(left - right);

    return Math.min(direct, MAJOR_CIRCLE.length - direct);
  }

  isCloselyRelated(other: Key): boolean {
    return this.circleOfFifthsDistance(other) <= 1 || this.relativeName() === other.name;
  }

  modulatesEasilyTo(other: Key): boolean {
    return this.circleOfFifthsDistance(other) <= 2 || this.isCloselyRelated(other);
  }

  toJSON(): KeyJSON {
    return {
      name: this.name,
      mode: this.mode,
      tonic: this.tonic().toString(),
      scale: this.scale.toJSON(),
      keySignature: {
        accidentalCount: this.keySignature.accidentalCount,
        accidentals: this.keySignature.accidentals.map((note) => note.toString()),
      },
    };
  }

  toString(): string {
    return this.name;
  }

  private majorReferenceName(): string {
    return this.mode === "major" ? this.tonic().toString() : this.relativeMajor().tonic().toString();
  }

  private relativeName(): string {
    return this.mode === "major" ? this.relativeMinor().name : this.relativeMajor().name;
  }
}

function buildKeySignature(tonic: Note, mode: KeyMode): KeySignature {
  const majorTonic = mode === "major" ? tonic.toString() : Scale.fromSymbol(`${tonic.toString()} Natural Minor`).noteAtDegree("III").toString();
  const accidentalCount = MAJOR_KEY_SIGNATURES.get(majorTonic);

  if (accidentalCount === undefined) {
    throw new Error(`Unsupported key signature: ${tonic.toString()} ${mode}`);
  }

  const names = accidentalCount > 0 ? SHARP_ORDER.slice(0, accidentalCount) : FLAT_ORDER.slice(0, Math.abs(accidentalCount));

  return {
    accidentalCount,
    accidentals: names.map((name) => Note.parse(name)),
  };
}

function chordExtensionSuffix(chord: Chord): string {
  if (chord.quality === "major7") {
    return "maj7";
  }

  if (chord.quality === "dominant7" || chord.quality === "minor7") {
    return "7";
  }

  if (chord.quality === "halfDiminished") {
    return "7";
  }

  if (chord.quality === "diminished7") {
    return "dim7";
  }

  return "";
}

function circleIndex(majorKeyName: string): number {
  const index = MAJOR_CIRCLE.indexOf(majorKeyName);

  if (index === -1) {
    throw new Error(`Unsupported circle of fifths key: ${majorKeyName}`);
  }

  return index;
}

export function pitchClassDistance(left: Note, right: Note): PitchClass {
  return normalizePitchClass(right.pitchClass - left.pitchClass);
}
