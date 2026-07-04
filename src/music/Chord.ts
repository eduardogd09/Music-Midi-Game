import { Interval } from "./Interval";
import { Note, NoteSpelling, PitchClass, normalizePitchClass } from "./Note";

export type ChordQuality =
  | "major"
  | "minor"
  | "diminished"
  | "augmented"
  | "sus2"
  | "sus4"
  | "major7"
  | "dominant7"
  | "minor7"
  | "halfDiminished"
  | "diminished7"
  | "add9"
  | "sixth"
  | "minorSixth"
  | "dominant9"
  | "dominant11"
  | "dominant13";

export type ChordInversion =
  | "root"
  | "first"
  | "second"
  | "third"
  | "fourth"
  | "fifth"
  | "unknown";

export type ChordBaseQuality = "major" | "minor" | "diminished" | "augmented" | "sus2" | "sus4";
export type ChordExtension = "none" | "6" | "7" | "maj7" | "dim7" | "add9" | "9" | "11" | "13";
export type ChordAlteration = "b5";

export interface ChordComponents {
  readonly root: NoteSpelling;
  readonly quality: ChordBaseQuality;
  readonly extension?: ChordExtension;
  readonly alterations?: readonly ChordAlteration[];
  readonly bass?: NoteSpelling;
}

export interface ChordDefinition {
  readonly quality: ChordQuality;
  readonly suffix: string;
  readonly aliases: readonly string[];
  readonly displayName: string;
  readonly intervalNames: readonly string[];
  readonly extensions?: readonly string[];
  readonly alterations?: readonly string[];
}

export interface ChordJSON {
  readonly root: string;
  readonly bass: string;
  readonly quality: ChordQuality;
  readonly symbol: string;
  readonly intervals: readonly string[];
  readonly notes: readonly string[];
  readonly extensions: readonly string[];
  readonly alterations: readonly string[];
  readonly inversion: ChordInversion;
  readonly displayName: string;
}

const CHORD_DEFINITIONS: readonly ChordDefinition[] = [
  define("major", "", ["maj", "M"], "Major", ["P1", "M3", "P5"]),
  define("minor", "m", ["min", "-"], "Minor", ["P1", "m3", "P5"]),
  define("diminished", "dim", ["o"], "Diminished", ["P1", "m3", "d5"]),
  define("augmented", "aug", ["+"], "Augmented", ["P1", "M3", "A5"]),
  define("sus2", "sus2", [], "Suspended 2", ["P1", "M2", "P5"]),
  define("sus4", "sus4", [], "Suspended 4", ["P1", "P4", "P5"]),
  define("major7", "maj7", ["M7"], "Major 7", ["P1", "M3", "P5", "M7"], ["7"]),
  define("dominant7", "7", ["dom7"], "Dominant 7", ["P1", "M3", "P5", "m7"], ["7"]),
  define("minor7", "m7", ["min7", "-7"], "Minor 7", ["P1", "m3", "P5", "m7"], ["7"]),
  define(
    "halfDiminished",
    "m7b5",
    ["ø", "ø7"],
    "Half-diminished",
    ["P1", "m3", "d5", "m7"],
    ["7"],
    ["b5"],
  ),
  define("diminished7", "dim7", ["o7"], "Diminished 7", ["P1", "m3", "d5", "d7"], ["7"]),
  define("add9", "add9", [], "Add 9", ["P1", "M3", "P5", "M9"], ["9"]),
  define("sixth", "6", [], "Sixth", ["P1", "M3", "P5", "M6"], ["6"]),
  define("minorSixth", "m6", ["min6"], "Minor 6", ["P1", "m3", "P5", "M6"], ["6"]),
  define("dominant9", "9", [], "Dominant 9", ["P1", "M3", "P5", "m7", "M9"], ["7", "9"]),
  define(
    "dominant11",
    "11",
    [],
    "Dominant 11",
    ["P1", "M3", "P5", "m7", "M9", "P11"],
    ["7", "9", "11"],
  ),
  define(
    "dominant13",
    "13",
    [],
    "Dominant 13",
    ["P1", "M3", "P5", "m7", "M9", "P11", "M13"],
    ["7", "9", "11", "13"],
  ),
];

const DEFINITIONS_BY_QUALITY = new Map(
  CHORD_DEFINITIONS.map((definition) => [definition.quality, definition]),
);

const DEFINITIONS_BY_SUFFIX = new Map<string, ChordDefinition>(
  CHORD_DEFINITIONS.flatMap((definition) => [
    [definition.suffix, definition],
    ...definition.aliases.map((alias): [string, ChordDefinition] => [alias, definition]),
  ]),
);

const SORTED_SUFFIXES = [...DEFINITIONS_BY_SUFFIX.keys()].sort((a, b) => b.length - a.length);
const INVERSION_NAMES: readonly ChordInversion[] = [
  "root",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
];

export class Chord {
  readonly root: Note;
  readonly bass: Note;
  readonly quality: ChordQuality;
  readonly intervals: readonly Interval[];
  readonly notes: readonly Note[];
  readonly extensions: readonly string[];
  readonly alterations: readonly string[];
  readonly inversion: ChordInversion;
  readonly displayName: string;

  private constructor(params: {
    readonly root: Note;
    readonly bass?: Note;
    readonly definition: ChordDefinition;
  }) {
    const bass = params.bass ?? params.root;

    this.root = params.root;
    this.bass = bass;
    this.quality = params.definition.quality;
    this.intervals = params.definition.intervalNames.map((name) => Interval.parse(name));
    this.notes = this.intervals.map((interval) => interval.transpose(params.root));
    this.extensions = [...(params.definition.extensions ?? [])];
    this.alterations = [...(params.definition.alterations ?? [])];
    this.inversion = resolveInversion(params.root, bass, this.notes);
    this.displayName = `${formatNoteName(params.root)} ${params.definition.displayName}`;
  }

  get symbol(): string {
    return this.toSymbol();
  }

  static fromSymbol(symbol: string): Chord {
    const parsed = parseChordSymbol(symbol);
    const definition = DEFINITIONS_BY_SUFFIX.get(parsed.suffix);

    if (!definition) {
      throw new Error(`Unsupported chord symbol: ${symbol}`);
    }

    return new Chord({
      root: parsed.root,
      bass: parsed.bass,
      definition,
    });
  }

  static fromComponents(components: ChordComponents): Chord {
    const definition = definitionFromComponents(components);

    return new Chord({
      root: Note.fromSpelling(components.root),
      bass: components.bass ? Note.fromSpelling(components.bass) : undefined,
      definition,
    });
  }

  static fromDefinition(root: Note, definition: ChordDefinition, bass?: Note): Chord {
    return new Chord({ root, bass, definition });
  }

  static detect(notes: readonly Note[]): Chord | null {
    return ChordIdentifier.identify(notes);
  }

  static identify(notes: readonly Note[]): Chord {
    const chord = Chord.detect(notes);

    if (!chord) {
      throw new Error("Could not identify chord.");
    }

    return chord;
  }

  static fromJSON(json: ChordJSON): Chord {
    return Chord.fromSymbol(json.symbol);
  }

  equals(other: Chord): boolean {
    return (
      this.quality === other.quality &&
      sameSpelledPitch(this.root, other.root) &&
      sameSpelledPitch(this.bass, other.bass)
    );
  }

  equalsIgnoringInversion(other: Chord): boolean {
    return this.quality === other.quality && sameSpelledPitch(this.root, other.root);
  }

  equalsIgnoringEnharmonic(other: Chord): boolean {
    return (
      this.quality === other.quality &&
      this.root.pitchClass === other.root.pitchClass &&
      this.bass.pitchClass === other.bass.pitchClass
    );
  }

  contains(note: Note): boolean {
    return this.notes.some((chordNote) => sameSpelledPitch(chordNote, note));
  }

  containsPitchClass(pitchClass: number): boolean {
    const normalized = normalizePitchClass(pitchClass);

    return this.notes.some((note) => note.pitchClass === normalized);
  }

  toJSON(): ChordJSON {
    return {
      root: formatNoteName(this.root),
      bass: formatNoteName(this.bass),
      quality: this.quality,
      symbol: this.toSymbol(),
      intervals: this.intervals.map((interval) => interval.toShortName()),
      notes: this.notes.map(formatNoteName),
      extensions: [...this.extensions],
      alterations: [...this.alterations],
      inversion: this.inversion,
      displayName: this.displayName,
    };
  }

  toString(): string {
    return this.toSymbol();
  }

  toSymbol(): string {
    const definition = getDefinition(this.quality);
    const base = `${formatNoteName(this.root)}${definition.suffix}`;

    if (this.bass.pitchClass === this.root.pitchClass) {
      return base;
    }

    return `${base}/${formatNoteName(this.bass)}`;
  }
}

class ChordIdentifier {
  static identify(notes: readonly Note[]): Chord | null {
    if (notes.length === 0) {
      return null;
    }

    const uniquePitchClasses = uniquePitchClassesFor(notes);

    if (uniquePitchClasses.length < 2) {
      return null;
    }

    const bass = getObservedBass(notes);
    const candidates = uniquePitchClasses.flatMap((rootPitchClass) =>
      CHORD_DEFINITIONS.flatMap((definition, definitionIndex) => {
        const expected = pitchClassSetFor(rootPitchClass, definition);

        if (!samePitchClassSet(uniquePitchClasses, expected)) {
          return [];
        }

        const root = chooseRootSpelling(rootPitchClass, notes);
        const chord = Chord.fromDefinition(root, definition, bass);

        return [{ chord, definitionIndex }];
      }),
    );

    if (candidates.length === 0) {
      return null;
    }

    return candidates.sort(compareCandidates)[0].chord;
  }
}

function define(
  quality: ChordQuality,
  suffix: string,
  aliases: readonly string[],
  displayName: string,
  intervalNames: readonly string[],
  extensions: readonly string[] = [],
  alterations: readonly string[] = [],
): ChordDefinition {
  return {
    quality,
    suffix,
    aliases,
    displayName,
    intervalNames,
    extensions,
    alterations,
  };
}

function definitionFromComponents(components: ChordComponents): ChordDefinition {
  const extension = components.extension ?? "none";
  const alterations = [...(components.alterations ?? [])].sort();
  const signature = `${components.quality}|${extension}|${alterations.join(",")}`;
  const qualityBySignature = new Map<string, ChordQuality>([
    ["major|none|", "major"],
    ["minor|none|", "minor"],
    ["diminished|none|", "diminished"],
    ["augmented|none|", "augmented"],
    ["sus2|none|", "sus2"],
    ["sus4|none|", "sus4"],
    ["major|maj7|", "major7"],
    ["major|7|", "dominant7"],
    ["minor|7|", "minor7"],
    ["minor|7|b5", "halfDiminished"],
    ["diminished|dim7|", "diminished7"],
    ["major|add9|", "add9"],
    ["major|6|", "sixth"],
    ["minor|6|", "minorSixth"],
    ["major|9|", "dominant9"],
    ["major|11|", "dominant11"],
    ["major|13|", "dominant13"],
  ]);
  const quality = qualityBySignature.get(signature);

  if (!quality) {
    throw new Error(`Unsupported chord component combination: ${signature}`);
  }

  return getDefinition(quality);
}

function parseChordSymbol(symbol: string): { root: Note; suffix: string; bass?: Note } {
  const trimmed = symbol.trim();
  const match = trimmed.match(/^([A-Ga-g][#b]{0,2})([^/]*)?(?:\/([A-Ga-g][#b]{0,2}))?$/);

  if (!match) {
    throw new Error(`Invalid chord symbol: ${symbol}`);
  }

  const [, rootName, rawSuffix = "", bassName] = match;
  const suffix = normalizeSuffix(rawSuffix);

  return {
    root: Note.parse(rootName),
    suffix,
    bass: bassName ? Note.parse(bassName) : undefined,
  };
}

function normalizeSuffix(suffix: string): string {
  if (DEFINITIONS_BY_SUFFIX.has(suffix)) {
    return suffix;
  }

  const matched = SORTED_SUFFIXES.find((knownSuffix) => knownSuffix === suffix);

  if (matched !== undefined) {
    return matched;
  }

  return suffix;
}

function pitchClassSetFor(rootPitchClass: PitchClass, definition: ChordDefinition): readonly PitchClass[] {
  return definition.intervalNames
    .map((name) => normalizePitchClass(rootPitchClass + Interval.parse(name).semitones))
    .sort((a, b) => a - b);
}

function uniquePitchClassesFor(notes: readonly Note[]): readonly PitchClass[] {
  return [...new Set(notes.map((note) => note.pitchClass))].sort((a, b) => a - b);
}

function samePitchClassSet(left: readonly PitchClass[], right: readonly PitchClass[]): boolean {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((pitchClass, index) => pitchClass === right[index]);
}

function getObservedBass(notes: readonly Note[]): Note {
  const allHaveOctaves = notes.every((note) => note.octave !== undefined);

  if (!allHaveOctaves) {
    return notes[0];
  }

  return [...notes].sort((a, b) => absolutePitch(a) - absolutePitch(b))[0];
}

function chooseRootSpelling(rootPitchClass: PitchClass, notes: readonly Note[]): Note {
  const spelledMatch = notes.find((note) => note.pitchClass === rootPitchClass && note.spelling);

  if (spelledMatch?.spelling) {
    return Note.fromSpelling(spelledMatch.spelling);
  }

  return Note.fromPitchClass(rootPitchClass);
}

function resolveInversion(root: Note, bass: Note, notes: readonly Note[]): ChordInversion {
  if (root.pitchClass === bass.pitchClass) {
    return "root";
  }

  const index = notes.findIndex((note) => note.pitchClass === bass.pitchClass);

  return INVERSION_NAMES[index] ?? "unknown";
}

function compareCandidates(
  left: { readonly chord: Chord; readonly definitionIndex: number },
  right: { readonly chord: Chord; readonly definitionIndex: number },
): number {
  const leftBassIsRoot = left.chord.bass.pitchClass === left.chord.root.pitchClass ? 0 : 1;
  const rightBassIsRoot = right.chord.bass.pitchClass === right.chord.root.pitchClass ? 0 : 1;

  if (leftBassIsRoot !== rightBassIsRoot) {
    return leftBassIsRoot - rightBassIsRoot;
  }

  const leftInversion = inversionRank(left.chord.inversion);
  const rightInversion = inversionRank(right.chord.inversion);

  if (leftInversion !== rightInversion) {
    return leftInversion - rightInversion;
  }

  return left.definitionIndex - right.definitionIndex;
}

function inversionRank(inversion: ChordInversion): number {
  const index = INVERSION_NAMES.indexOf(inversion);

  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function getDefinition(quality: ChordQuality): ChordDefinition {
  const definition = DEFINITIONS_BY_QUALITY.get(quality);

  if (!definition) {
    throw new Error(`Unsupported chord quality: ${quality}`);
  }

  return definition;
}

function absolutePitch(note: Note): number {
  if (note.octave === undefined) {
    return note.pitchClass;
  }

  return (note.octave + 1) * 12 + note.pitchClass;
}

function sameSpelledPitch(left: Note, right: Note): boolean {
  if (left.pitchClass !== right.pitchClass) {
    return false;
  }

  if (!left.spelling || !right.spelling) {
    return true;
  }

  return (
    left.spelling.letter === right.spelling.letter &&
    left.spelling.accidental === right.spelling.accidental
  );
}

function formatNoteName(note: Note): string {
  if (!note.spelling) {
    return note.getName("sharp");
  }

  const accidentals: Record<NonNullable<typeof note.spelling>["accidental"], string> = {
    [-2]: "bb",
    [-1]: "b",
    0: "",
    1: "#",
    2: "##",
  };
  const accidental = accidentals[note.spelling.accidental];

  return `${note.spelling.letter}${accidental}`;
}
