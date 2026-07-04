import { Chord, ChordAlteration, ChordBaseQuality, ChordExtension } from "../../music/Chord";
import { Key, KeyMode } from "../../music/Key";
import { Note, NoteLetter } from "../../music/Note";
import { Scale, ScaleMode } from "../../music/Scale";
import {
  ChordEducation,
  DomainAccidental,
  DomainOption,
  EducationLevel,
  NOTE_LETTERS,
} from "../chord/ChordEducation";
import { ChordBuilder } from "../chord/ChordBuilder";
import { ChordValidationOptions } from "../chord/ChordValidator";
import { KeyBuilder } from "../key/KeyBuilder";
import { ScaleBuilder } from "../scale/ScaleBuilder";

export interface PlaygroundIntent {
  readonly notesText: string;
  readonly educationLevel: EducationLevel;
  readonly chordRootLetter: NoteLetter;
  readonly chordAccidental: DomainAccidental;
  readonly chordQuality: ChordBaseQuality;
  readonly chordExtension: ChordExtension;
  readonly chordAlteration: "none" | ChordAlteration;
  readonly chordBassMode: "none" | "slash";
  readonly chordBassLetter: NoteLetter;
  readonly chordBassAccidental: DomainAccidental;
  readonly scaleRootLetter: NoteLetter;
  readonly scaleAccidental: DomainAccidental;
  readonly scaleType: ScaleMode;
  readonly keyTonicLetter: NoteLetter;
  readonly keyAccidental: DomainAccidental;
  readonly keyMode: KeyMode;
}

export interface PlaygroundOptions {
  readonly noteLetters: readonly NoteLetter[];
  readonly accidentals: readonly DomainOption<DomainAccidental>[];
  readonly chordQualities: readonly DomainOption<ChordBaseQuality>[];
  readonly chordExtensions: readonly DomainOption<ChordExtension>[];
  readonly chordAlterations: readonly DomainOption<"none" | ChordAlteration>[];
  readonly scaleTypes: readonly DomainOption<ScaleMode>[];
  readonly keyModes: readonly DomainOption<KeyMode>[];
}

export interface PlaygroundAnalysis {
  readonly parsedNotes: readonly Note[];
  readonly duplicateNoteCount: number;
  readonly detectedChord: Chord | null;
  readonly noteError: string | null;
  readonly compatibleScales: readonly Scale[];
  readonly compatibleKeys: readonly KeyAnalysis[];
  readonly pitchClasses: readonly number[];
  readonly detectedIntervals: readonly string[];
  readonly builtChord: Result<Chord>;
  readonly builtScale: Result<Scale>;
  readonly builtKey: Result<Key>;
  readonly options: PlaygroundOptions;
}

export interface KeyAnalysis {
  readonly key: Key;
  readonly degree: string | null;
  readonly diatonic: boolean;
}

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

const SCALE_TYPES: readonly DomainOption<ScaleMode>[] = [
  { label: "Major", value: "major" },
  { label: "Natural Minor", value: "naturalMinor" },
  { label: "Harmonic Minor", value: "harmonicMinor" },
  { label: "Melodic Minor", value: "melodicMinor" },
];

const KEY_MODES: readonly DomainOption<KeyMode>[] = [
  { label: "Major", value: "major" },
  { label: "Minor", value: "minor" },
];

export class PlaygroundDomain {
  constructor(private readonly education = new ChordEducation()) {}

  analyze(intent: PlaygroundIntent): PlaygroundAnalysis {
    const options = this.getOptions(intent.educationLevel);
    const parsed = this.parseNotes(intent.notesText);
    const detectedChord = parsed.ok ? Chord.detect(parsed.value) : null;

    return {
      parsedNotes: parsed.ok ? parsed.value : [],
      duplicateNoteCount: parsed.ok ? countDuplicatePitchClasses(parsed.value) : 0,
      detectedChord,
      noteError: parsed.ok ? (detectedChord ? null : "Nenhum acorde suportado foi detectado.") : parsed.error,
      compatibleScales: detectedChord ? this.findCompatibleScales(detectedChord, options) : [],
      compatibleKeys: detectedChord ? this.findCompatibleKeys(detectedChord, options) : [],
      pitchClasses: parsed.ok ? uniquePitchClasses(parsed.value) : [],
      detectedIntervals: detectedChord ? detectedChord.intervals.map((interval) => interval.toShortName()) : [],
      builtChord: safe(() => this.buildChord(intent)),
      builtScale: safe(() => this.buildScale(intent)),
      builtKey: safe(() => this.buildKey(intent)),
      options,
    };
  }

  getOptions(level: EducationLevel): PlaygroundOptions {
    return {
      noteLetters: NOTE_LETTERS,
      accidentals: this.education.getAvailableAccidentals(level),
      chordQualities: this.education.getAvailableChordQualities(level),
      chordExtensions: this.education.getAvailableExtensions(level),
      chordAlterations: this.education.getAvailableAlterations(level),
      scaleTypes: SCALE_TYPES,
      keyModes: KEY_MODES,
    };
  }

  parseNotes(value: string): Result<readonly Note[]> {
    const tokens = value
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      return { ok: false, error: "Digite ao menos uma nota." };
    }

    try {
      return { ok: true, value: tokens.map((token) => Note.parse(token)) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Entrada de notas invalida." };
    }
  }

  private buildChord(intent: PlaygroundIntent): Chord {
    const builder = new ChordBuilder()
      .setRoot(intent.chordRootLetter)
      .setAccidental(intent.chordAccidental)
      .setQuality(intent.chordQuality)
      .setExtension(intent.chordExtension)
      .setAlterations(intent.chordAlteration === "none" ? [] : [intent.chordAlteration]);

    if (intent.chordBassMode === "slash") {
      builder.setBass(intent.chordBassLetter, intent.chordBassAccidental);
    }

    return builder.build(validationOptionsFor(intent.educationLevel));
  }

  private buildScale(intent: PlaygroundIntent): Scale {
    return new ScaleBuilder()
      .setRoot(intent.scaleRootLetter)
      .setAccidental(intent.scaleAccidental)
      .setMode(intent.scaleType)
      .build();
  }

  private buildKey(intent: PlaygroundIntent): Key {
    return new KeyBuilder()
      .setTonic(intent.keyTonicLetter)
      .setAccidental(intent.keyAccidental)
      .setMode(intent.keyMode)
      .build();
  }

  private findCompatibleScales(chord: Chord, options: PlaygroundOptions): readonly Scale[] {
    return options.noteLetters.flatMap((letter) =>
      options.accidentals.flatMap((accidental) =>
        options.scaleTypes.flatMap((type) => {
          const scale = safe(() =>
            new ScaleBuilder().setRoot(letter).setAccidental(accidental.value).setMode(type.value).build(),
          );

          return scale.ok && scale.value.containsChord(chord) ? [scale.value] : [];
        }),
      ),
    );
  }

  private findCompatibleKeys(chord: Chord, options: PlaygroundOptions): readonly KeyAnalysis[] {
    return options.noteLetters.flatMap((letter) =>
      options.accidentals.flatMap((accidental) =>
        options.keyModes.flatMap((mode) => {
          const key = safe(() =>
            new KeyBuilder().setTonic(letter).setAccidental(accidental.value).setMode(mode.value).build(),
          );

          if (!key.ok) {
            return [];
          }

          const degree = key.value.degreeOfChord(chord);

          return degree
            ? [
                {
                  key: key.value,
                  degree,
                  diatonic: key.value.isDiatonic(chord),
                },
              ]
            : [];
        }),
      ),
    );
  }
}

function validationOptionsFor(level: EducationLevel): ChordValidationOptions {
  return {
    mode: "educational",
    level,
    requireBassInChord: true,
  };
}

function safe<T>(factory: () => T): Result<T> {
  try {
    return { ok: true, value: factory() };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Operacao invalida." };
  }
}

function uniquePitchClasses(notes: readonly Note[]): readonly number[] {
  return [...new Set(notes.map((note) => note.pitchClass))].sort((a, b) => a - b);
}

function countDuplicatePitchClasses(notes: readonly Note[]): number {
  return notes.length - uniquePitchClasses(notes).length;
}
