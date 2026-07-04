import { Chord, ChordAlteration, ChordBaseQuality, ChordExtension } from "../../music/Chord";
import { NoteLetter } from "../../music/Note";
import { accidentalToSpellingValue, DomainAccidental, EducationLevel } from "./ChordEducation";

export type ChordValidationMode = "free" | "educational";

export interface ChordBuildIntent {
  readonly rootLetter: NoteLetter;
  readonly accidental: DomainAccidental;
  readonly quality: ChordBaseQuality;
  readonly extension?: ChordExtension;
  readonly alterations?: readonly ChordAlteration[];
  readonly bass?: {
    readonly letter: NoteLetter;
    readonly accidental: DomainAccidental;
  };
}

export interface ChordValidationOptions {
  readonly mode: ChordValidationMode;
  readonly level?: EducationLevel;
  readonly allowDoubleAccidentals?: boolean;
  readonly requireBassInChord?: boolean;
  readonly allowedQualities?: readonly ChordBaseQuality[];
  readonly allowedExtensions?: readonly ChordExtension[];
}

export interface ChordValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export class ChordValidator {
  validate(intent: ChordBuildIntent, options: ChordValidationOptions = { mode: "free" }): ChordValidationResult {
    const errors: string[] = [];

    try {
      const chord = Chord.fromComponents({
        root: {
          letter: intent.rootLetter,
          accidental: accidentalToSpellingValue(intent.accidental),
        },
        quality: intent.quality,
        extension: intent.extension ?? "none",
        alterations: intent.alterations ?? [],
        bass: intent.bass
          ? {
              letter: intent.bass.letter,
              accidental: accidentalToSpellingValue(intent.bass.accidental),
            }
          : undefined,
      });

      if (options.mode === "educational") {
        errors.push(...this.validateEducational(intent, chord, options));
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Invalid chord construction.");
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private validateEducational(
    intent: ChordBuildIntent,
    chord: Chord,
    options: ChordValidationOptions,
  ): readonly string[] {
    const errors: string[] = [];
    const allowDoubleAccidentals = options.allowDoubleAccidentals ?? options.level === "advanced";
    const requireBassInChord = options.requireBassInChord ?? true;

    if (!allowDoubleAccidentals && hasDoubleAccidental(intent)) {
      errors.push("Double accidentals are hidden in educational mode by default.");
    }

    if (options.allowedQualities && !options.allowedQualities.includes(intent.quality)) {
      errors.push(`Chord quality is not enabled for this educational context: ${intent.quality}.`);
    }

    if (options.allowedExtensions && !options.allowedExtensions.includes(intent.extension ?? "none")) {
      errors.push(`Chord extension is not enabled for this educational context: ${intent.extension ?? "none"}.`);
    }

    if (requireBassInChord && intent.bass && !chord.contains(chord.bass)) {
      errors.push("Slash bass must belong to the chord in educational mode.");
    }

    return errors;
  }
}

function hasDoubleAccidental(intent: ChordBuildIntent): boolean {
  return (
    intent.accidental === "double-flat" ||
    intent.accidental === "double-sharp" ||
    intent.bass?.accidental === "double-flat" ||
    intent.bass?.accidental === "double-sharp"
  );
}
