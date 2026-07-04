import { Note, NoteLetter, NoteSpelling, normalizePitchClass } from "./Note";

export type IntervalQuality = "perfect" | "major" | "minor" | "augmented" | "diminished";
export type IntervalShortName = `${"P" | "M" | "m" | "A" | "d"}${number}`;
export type IntervalLanguage = "en" | "pt";

const LETTERS: readonly NoteLetter[] = ["C", "D", "E", "F", "G", "A", "B"];
const NATURAL_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const;
const PERFECT_INTERVAL_NUMBERS = new Set([1, 4, 5]);

const QUALITY_TO_SHORT: Record<IntervalQuality, "P" | "M" | "m" | "A" | "d"> = {
  perfect: "P",
  major: "M",
  minor: "m",
  augmented: "A",
  diminished: "d",
};

const SHORT_TO_QUALITY = new Map<string, IntervalQuality>([
  ["P", "perfect"],
  ["M", "major"],
  ["m", "minor"],
  ["A", "augmented"],
  ["d", "diminished"],
]);

const QUALITY_ALIASES = new Map<string, IntervalQuality>([
  ["perfect", "perfect"],
  ["perfeito", "perfect"],
  ["perfeita", "perfect"],
  ["major", "major"],
  ["maior", "major"],
  ["minor", "minor"],
  ["menor", "minor"],
  ["augmented", "augmented"],
  ["aumentado", "augmented"],
  ["aumentada", "augmented"],
  ["diminished", "diminished"],
  ["diminuto", "diminished"],
  ["diminuta", "diminished"],
]);

const EN_ORDINALS = [
  "",
  "unison",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "octave",
  "ninth",
  "tenth",
  "eleventh",
  "twelfth",
  "thirteenth",
] as const;

const PT_ORDINALS = [
  "",
  "unissono",
  "segunda",
  "terca",
  "quarta",
  "quinta",
  "sexta",
  "setima",
  "oitava",
  "nona",
  "decima",
  "decima primeira",
  "decima segunda",
  "decima terceira",
] as const;

const ORDINAL_ALIASES = new Map<string, number>([
  ...ordinalEntries(EN_ORDINALS),
  ...ordinalEntries(PT_ORDINALS),
]);

const CANONICAL_INTERVALS_BY_SEMITONE = [
  "P1",
  "m2",
  "M2",
  "m3",
  "M3",
  "P4",
  "A4",
  "P5",
  "m6",
  "M6",
  "m7",
  "M7",
] as const;

/**
 * Represents a theoretical interval by quality and diatonic number.
 * The semitone distance is derived from that theory, so enharmonic intervals
 * such as A4 and d5 remain distinct even when they sound the same.
 */
export class Interval {
  readonly quality: IntervalQuality;
  readonly number: number;

  constructor(quality: IntervalQuality, number: number) {
    if (!Number.isInteger(number) || number < 1) {
      throw new RangeError("Interval number must be a positive integer.");
    }

    validateQualityForNumber(quality, number);

    this.quality = quality;
    this.number = number;
  }

  static fromShortName(value: string): Interval {
    const match = value.trim().match(/^([PMAmd])(\d+)$/);

    if (!match) {
      throw new Error(`Invalid interval short name: ${value}`);
    }

    const [, qualityToken, numberToken] = match;
    const quality = SHORT_TO_QUALITY.get(qualityToken);

    if (!quality) {
      throw new Error(`Invalid interval quality: ${qualityToken}`);
    }

    return new Interval(quality, Number(numberToken));
  }

  static parse(value: string): Interval {
    const trimmed = normalizeText(value);

    if (/^[PMAmd]\d+$/.test(value.trim())) {
      return Interval.fromShortName(value);
    }

    const qualityFirst = trimmed.match(/^([a-z]+)\s+(.+)$/);
    const qualityLast = trimmed.match(/^(.+)\s+([a-z]+)$/);

    for (const match of [qualityFirst, qualityLast]) {
      if (!match) {
        continue;
      }

      const first = match[1];
      const second = match[2];
      const quality = QUALITY_ALIASES.get(first) ?? QUALITY_ALIASES.get(second);
      const ordinal = ORDINAL_ALIASES.get(first) ?? ORDINAL_ALIASES.get(second);

      if (quality && ordinal !== undefined) {
        return new Interval(quality, ordinal);
      }
    }

    throw new Error(`Invalid interval name: ${value}`);
  }

  static fromSemitones(semitones: number): Interval {
    if (!Number.isInteger(semitones) || semitones < 0) {
      throw new RangeError("Semitone distance must be a non-negative integer.");
    }

    const octaveOffset = Math.floor(semitones / 12) * 7;
    const simpleInterval = Interval.fromShortName(
      CANONICAL_INTERVALS_BY_SEMITONE[normalizePitchClass(semitones)],
    );

    return new Interval(simpleInterval.quality, simpleInterval.number + octaveOffset);
  }

  static between(from: Note, to: Note): Interval {
    const semitones = ascendingSemitoneDistance(from, to);

    if (!from.spelling || !to.spelling) {
      return Interval.fromSemitones(semitones);
    }

    const number = ascendingDiatonicNumber(from, to);
    const baseSemitones = baseSemitonesForNumber(number);
    const difference = semitones - baseSemitones;
    const quality = qualityFromDifference(number, difference);

    return new Interval(quality, number);
  }

  get semitones(): number {
    return semitonesFor(this.quality, this.number);
  }

  get simpleNumber(): number {
    return ((this.number - 1) % 7) + 1;
  }

  toShortName(): IntervalShortName {
    return `${QUALITY_TO_SHORT[this.quality]}${this.number}` as IntervalShortName;
  }

  toName(language: IntervalLanguage = "en"): string {
    const ordinals = language === "en" ? EN_ORDINALS : PT_ORDINALS;
    const ordinal = ordinals[this.number] ?? `${this.number}`;

    if (language === "pt") {
      return `${ordinal} ${qualityName(this.quality, "pt")}`;
    }

    return `${qualityName(this.quality, "en")} ${ordinal}`;
  }

  invert(): Interval {
    return new Interval(invertQuality(this.quality), 9 - this.simpleNumber);
  }

  transpose(note: Note): Note {
    const octave = note.octave === undefined ? undefined : note.octave + Math.floor(this.semitones / 12);

    if (!note.spelling) {
      return Note.fromPitchClass(note.pitchClass + this.semitones, octave);
    }

    const sourceLetterIndex = LETTERS.indexOf(note.spelling.letter);
    const targetLetterIndex = (sourceLetterIndex + this.number - 1) % LETTERS.length;
    const targetLetter = LETTERS[targetLetterIndex];
    const expectedPitchClass = normalizePitchClass(note.pitchClass + this.semitones);
    const accidental = accidentalFor(targetLetter, expectedPitchClass);

    return Note.fromSpelling({ letter: targetLetter, accidental }, octave);
  }

  equals(other: Interval): boolean {
    return this.quality === other.quality && this.number === other.number;
  }

  hasSameSemitones(other: Interval): boolean {
    return this.semitones === other.semitones;
  }

  compareSemitones(other: Interval): number {
    return this.semitones - other.semitones;
  }
}

function validateQualityForNumber(quality: IntervalQuality, number: number): void {
  const perfectFamily = PERFECT_INTERVAL_NUMBERS.has(((number - 1) % 7) + 1);

  if (perfectFamily && (quality === "major" || quality === "minor")) {
    throw new Error(`${quality} is not valid for interval ${number}.`);
  }

  if (!perfectFamily && quality === "perfect") {
    throw new Error(`perfect is not valid for interval ${number}.`);
  }
}

function semitonesFor(quality: IntervalQuality, number: number): number {
  const simpleNumber = ((number - 1) % 7) + 1;
  const octaves = Math.floor((number - 1) / 7);
  const base = NATURAL_SEMITONES[simpleNumber - 1] + octaves * 12;
  const perfectFamily = PERFECT_INTERVAL_NUMBERS.has(simpleNumber);

  if (quality === "perfect" || quality === "major") {
    return base;
  }

  if (quality === "augmented") {
    return base + 1;
  }

  if (quality === "minor") {
    return base - 1;
  }

  return perfectFamily ? base - 1 : base - 2;
}

function baseSemitonesForNumber(number: number): number {
  const simpleNumber = ((number - 1) % 7) + 1;
  const octaves = Math.floor((number - 1) / 7);

  return NATURAL_SEMITONES[simpleNumber - 1] + octaves * 12;
}

function qualityFromDifference(number: number, difference: number): IntervalQuality {
  const perfectFamily = PERFECT_INTERVAL_NUMBERS.has(((number - 1) % 7) + 1);

  if (difference === 1) {
    return "augmented";
  }

  if (difference === 0) {
    return perfectFamily ? "perfect" : "major";
  }

  if (!perfectFamily && difference === -1) {
    return "minor";
  }

  if (difference === (perfectFamily ? -1 : -2)) {
    return "diminished";
  }

  throw new Error(`Unsupported interval alteration: ${difference}`);
}

function ascendingSemitoneDistance(from: Note, to: Note): number {
  if (from.octave !== undefined && to.octave !== undefined) {
    const fromAbsolute = (from.octave + 1) * 12 + from.pitchClass;
    const toAbsolute = (to.octave + 1) * 12 + to.pitchClass;

    if (toAbsolute < fromAbsolute) {
      throw new Error("Descending intervals are not supported yet.");
    }

    return toAbsolute - fromAbsolute;
  }

  return normalizePitchClass(to.pitchClass - from.pitchClass);
}

function ascendingDiatonicNumber(from: Note, to: Note): number {
  if (!from.spelling || !to.spelling) {
    throw new Error("Diatonic interval calculation requires note spellings.");
  }

  const fromIndex = LETTERS.indexOf(from.spelling.letter);
  const toIndex = LETTERS.indexOf(to.spelling.letter);

  if (from.octave !== undefined && to.octave !== undefined) {
    const distance = (to.octave - from.octave) * 7 + toIndex - fromIndex;

    if (distance < 0) {
      throw new Error("Descending intervals are not supported yet.");
    }

    return distance + 1;
  }

  return ((toIndex - fromIndex + 7) % 7) + 1;
}

function accidentalFor(letter: NoteLetter, pitchClass: number): NoteSpelling["accidental"] {
  const naturalPitchClass = NATURAL_SEMITONES[LETTERS.indexOf(letter)];
  const difference = normalizePitchClass(pitchClass - naturalPitchClass);

  if (difference === 0) {
    return 0;
  }

  if (difference === 1) {
    return 1;
  }

  if (difference === 2) {
    return 2;
  }

  if (difference === 11) {
    return -1;
  }

  if (difference === 10) {
    return -2;
  }

  throw new Error("Transposition requires accidentals beyond double sharps or flats.");
}

function invertQuality(quality: IntervalQuality): IntervalQuality {
  if (quality === "major") {
    return "minor";
  }

  if (quality === "minor") {
    return "major";
  }

  if (quality === "augmented") {
    return "diminished";
  }

  if (quality === "diminished") {
    return "augmented";
  }

  return "perfect";
}

function qualityName(quality: IntervalQuality, language: IntervalLanguage): string {
  if (language === "pt") {
    return {
      perfect: "perfeito",
      major: "maior",
      minor: "menor",
      augmented: "aumentado",
      diminished: "diminuto",
    }[quality];
  }

  return quality;
}

function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function ordinalEntries(values: readonly string[]): Array<[string, number]> {
  return values.flatMap((name, index) => (name ? [[name, index]] : []));
}
