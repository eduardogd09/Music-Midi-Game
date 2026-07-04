import { Chord } from "./Chord";
import { Interval } from "./Interval";
import { Note, NoteLetter, NoteSpelling, PitchClass, normalizePitchClass } from "./Note";

export type ScaleMode = "major" | "naturalMinor" | "harmonicMinor" | "melodicMinor" | "custom";
export type ScaleDegreeRoman = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII";

export interface ScaleDefinition {
  readonly name: ScaleMode;
  readonly aliases: readonly string[];
  readonly displayName: string;
  readonly pattern: readonly number[];
}

export interface ScaleDegree {
  readonly number: number;
  readonly roman: ScaleDegreeRoman;
  readonly note: Note;
  readonly interval: Interval;
}

export interface ScaleJSON {
  readonly root: string;
  readonly name: ScaleMode;
  readonly displayName: string;
  readonly pattern: readonly number[];
  readonly notes: readonly string[];
  readonly degrees: readonly string[];
  readonly intervals: readonly string[];
  readonly mode: ScaleMode;
}

export interface ScaleComponents {
  readonly root: NoteSpelling;
  readonly name: ScaleMode;
}

const LETTERS: readonly NoteLetter[] = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_PITCH_CLASSES = new Map<NoteLetter, number>([
  ["C", 0],
  ["D", 2],
  ["E", 4],
  ["F", 5],
  ["G", 7],
  ["A", 9],
  ["B", 11],
]);
const ROMAN_DEGREES: readonly ScaleDegreeRoman[] = ["I", "II", "III", "IV", "V", "VI", "VII"];
const STEP_LABELS = new Map<number, string>([
  [1, "ST"],
  [2, "T"],
  [3, "A2"],
]);

const SCALE_DEFINITIONS: readonly ScaleDefinition[] = [
  defineScale("major", ["major", "ionian"], "Major", [2, 2, 1, 2, 2, 2, 1]),
  defineScale("naturalMinor", ["natural minor", "minor", "aeolian"], "Natural Minor", [2, 1, 2, 2, 1, 2, 2]),
  defineScale("harmonicMinor", ["harmonic minor"], "Harmonic Minor", [2, 1, 2, 2, 1, 3, 1]),
  defineScale("melodicMinor", ["melodic minor"], "Melodic Minor", [2, 1, 2, 2, 2, 2, 1]),
];

const DEFINITIONS_BY_NAME = new Map(SCALE_DEFINITIONS.map((definition) => [definition.name, definition]));
const DEFINITIONS_BY_ALIAS = new Map<string, ScaleDefinition>(
  SCALE_DEFINITIONS.flatMap((definition) =>
    definition.aliases.map((alias): [string, ScaleDefinition] => [normalizeText(alias), definition]),
  ),
);

export class Scale {
  readonly root: Note;
  readonly name: ScaleMode;
  readonly displayName: string;
  readonly pattern: readonly number[];
  readonly notes: readonly Note[];
  readonly degrees: readonly ScaleDegree[];
  readonly intervals: readonly Interval[];
  readonly mode: ScaleMode;

  private constructor(params: {
    readonly root: Note;
    readonly definition: ScaleDefinition;
  }) {
    this.root = params.root;
    this.name = params.definition.name;
    this.displayName = `${formatNoteName(params.root)} ${params.definition.displayName}`;
    this.pattern = [...params.definition.pattern];
    this.notes = buildScaleNotes(params.root, params.definition.pattern);
    this.intervals = this.notes.map((note) => Interval.between(params.root, note));
    this.degrees = this.notes.map((note, index) => ({
      number: index + 1,
      roman: ROMAN_DEGREES[index],
      note,
      interval: this.intervals[index],
    }));
    this.mode = params.definition.name;
  }

  static fromSymbol(symbol: string): Scale {
    const match = symbol.trim().match(/^([A-Ga-g][#b]{0,2})\s+(.+)$/);

    if (!match) {
      throw new Error(`Invalid scale symbol: ${symbol}`);
    }

    const [, rootName, scaleName] = match;
    const definition = DEFINITIONS_BY_ALIAS.get(normalizeText(scaleName));

    if (!definition) {
      throw new Error(`Unsupported scale: ${symbol}`);
    }

    return new Scale({ root: Note.parse(rootName), definition });
  }

  static fromPattern(root: Note, pattern: readonly number[]): Scale {
    validatePattern(pattern);

    return new Scale({
      root,
      definition: {
        name: "custom",
        aliases: [],
        displayName: "Custom",
        pattern: [...pattern],
      },
    });
  }

  static fromComponents(components: ScaleComponents): Scale {
    if (components.name === "custom") {
      throw new Error("Custom scales require Scale.fromPattern().");
    }

    return new Scale({
      root: Note.fromSpelling(components.root),
      definition: getScaleDefinition(components.name),
    });
  }

  static fromJSON(json: ScaleJSON): Scale {
    if (json.name === "custom") {
      return Scale.fromPattern(Note.parse(json.root), json.pattern);
    }

    return Scale.fromSymbol(`${json.root} ${getScaleDefinition(json.name).displayName}`);
  }

  degree(degree: number | ScaleDegreeRoman): ScaleDegree {
    const index = degreeToIndex(degree);
    const scaleDegree = this.degrees[index];

    if (!scaleDegree) {
      throw new RangeError(`Invalid scale degree: ${degree}`);
    }

    return scaleDegree;
  }

  noteAtDegree(degree: number | ScaleDegreeRoman): Note {
    return this.degree(degree).note;
  }

  degreeOf(note: Note): ScaleDegree | null {
    return this.degrees.find((degree) => degree.note.pitchClass === note.pitchClass) ?? null;
  }

  buildTriads(): readonly Chord[] {
    return buildDiatonicChords(this, 3);
  }

  buildSeventhChords(): readonly Chord[] {
    return buildDiatonicChords(this, 4);
  }

  equals(other: Scale): boolean {
    return this.name === other.name && sameSpelledPitch(this.root, other.root);
  }

  equalsIgnoringEnharmonic(other: Scale): boolean {
    return this.name === other.name && this.root.pitchClass === other.root.pitchClass;
  }

  samePitchCollection(other: Scale): boolean {
    return samePitchClassSet(uniquePitchClasses(this.notes), uniquePitchClasses(other.notes));
  }

  contains(note: Note): boolean {
    return this.notes.some((scaleNote) => scaleNote.pitchClass === note.pitchClass);
  }

  containsChord(chord: Chord): boolean {
    return chord.notes.every((note) => this.contains(note));
  }

  stepLabels(): readonly string[] {
    return this.pattern.map((step) => STEP_LABELS.get(step) ?? `${step}ST`);
  }

  toJSON(): ScaleJSON {
    return {
      root: formatNoteName(this.root),
      name: this.name,
      displayName: this.displayName,
      pattern: [...this.pattern],
      notes: this.notes.map(formatNoteName),
      degrees: this.degrees.map((degree) => degree.roman),
      intervals: this.intervals.map((interval) => interval.toShortName()),
      mode: this.mode,
    };
  }

  toString(): string {
    return this.displayName;
  }
}

function defineScale(
  name: ScaleMode,
  aliases: readonly string[],
  displayName: string,
  pattern: readonly number[],
): ScaleDefinition {
  validatePattern(pattern);

  return { name, aliases, displayName, pattern };
}

function buildScaleNotes(root: Note, pattern: readonly number[]): readonly Note[] {
  if (!root.spelling) {
    throw new Error("Scale construction requires a spelled root note.");
  }

  const notes: Note[] = [root];
  let cumulativeSemitones = 0;

  for (let index = 1; index < pattern.length; index += 1) {
    cumulativeSemitones += pattern[index - 1];
    const letter = LETTERS[(LETTERS.indexOf(root.spelling.letter) + index) % LETTERS.length];
    const pitchClass = normalizePitchClass(root.pitchClass + cumulativeSemitones);
    notes.push(Note.fromSpelling({ letter, accidental: accidentalFor(letter, pitchClass) }));
  }

  return notes;
}

function buildDiatonicChords(scale: Scale, size: 3 | 4): readonly Chord[] {
  return scale.degrees.map((degree) => {
    const chordNotes = Array.from({ length: size }, (_, index) =>
      scale.notes[(degree.number - 1 + index * 2) % scale.notes.length],
    );
    const chord = Chord.detect(chordNotes);

    if (!chord) {
      throw new Error(`Unsupported diatonic chord on degree ${degree.roman} of ${scale.displayName}.`);
    }

    return chord;
  });
}

function validatePattern(pattern: readonly number[]): void {
  if (pattern.length !== 7 || pattern.some((step) => !Number.isInteger(step) || step <= 0)) {
    throw new Error("Scale patterns must contain seven positive integer steps.");
  }

  const total = pattern.reduce((sum, step) => sum + step, 0);

  if (total !== 12) {
    throw new Error("Scale patterns must add up to 12 semitones.");
  }
}

function accidentalFor(letter: NoteLetter, pitchClass: PitchClass): NoteSpelling["accidental"] {
  const naturalPitchClass = NATURAL_PITCH_CLASSES.get(letter);

  if (naturalPitchClass === undefined) {
    throw new Error(`Invalid note letter: ${letter}`);
  }

  const difference = normalizePitchClass(pitchClass - naturalPitchClass);

  if (difference <= 2) {
    return difference as NoteSpelling["accidental"];
  }

  if (difference >= 10) {
    return (difference - 12) as NoteSpelling["accidental"];
  }

  throw new Error("Scale spelling requires accidentals beyond double sharps or flats.");
}

function degreeToIndex(degree: number | ScaleDegreeRoman): number {
  if (typeof degree === "number") {
    return degree - 1;
  }

  return ROMAN_DEGREES.indexOf(degree);
}

function getScaleDefinition(name: ScaleMode): ScaleDefinition {
  const definition = DEFINITIONS_BY_NAME.get(name);

  if (!definition) {
    throw new Error(`Unsupported scale mode: ${name}`);
  }

  return definition;
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function uniquePitchClasses(notes: readonly Note[]): readonly PitchClass[] {
  return [...new Set(notes.map((note) => note.pitchClass))].sort((a, b) => a - b);
}

function samePitchClassSet(left: readonly PitchClass[], right: readonly PitchClass[]): boolean {
  return left.length === right.length && left.every((pitchClass, index) => pitchClass === right[index]);
}

function sameSpelledPitch(left: Note, right: Note): boolean {
  return formatNoteName(left) === formatNoteName(right);
}

function formatNoteName(note: Note): string {
  return note.toString();
}
