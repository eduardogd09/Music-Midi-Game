import { Chord, ChordAlteration, ChordBaseQuality, ChordExtension } from "../../music/Chord";
import { NoteLetter } from "../../music/Note";
import { accidentalToSpellingValue, DomainAccidental } from "./ChordEducation";
import { ChordBuildIntent, ChordValidationOptions, ChordValidator } from "./ChordValidator";

export class ChordBuilder {
  private intent: ChordBuildIntent = {
    rootLetter: "C",
    accidental: "natural",
    quality: "major",
    extension: "none",
    alterations: [],
  };

  constructor(private readonly validator = new ChordValidator()) {}

  setRoot(letter: NoteLetter): this {
    this.intent = { ...this.intent, rootLetter: letter };
    return this;
  }

  setAccidental(accidental: DomainAccidental): this {
    this.intent = { ...this.intent, accidental };
    return this;
  }

  setQuality(quality: ChordBaseQuality): this {
    this.intent = { ...this.intent, quality };
    return this;
  }

  setExtension(extension: ChordExtension): this {
    this.intent = { ...this.intent, extension };
    return this;
  }

  setAlterations(alterations: readonly ChordAlteration[]): this {
    this.intent = { ...this.intent, alterations };
    return this;
  }

  setBass(letter: NoteLetter, accidental: DomainAccidental = "natural"): this {
    this.intent = { ...this.intent, bass: { letter, accidental } };
    return this;
  }

  clearBass(): this {
    this.intent = { ...this.intent, bass: undefined };
    return this;
  }

  build(options: ChordValidationOptions = { mode: "free" }): Chord {
    const validation = this.validator.validate(this.intent, options);

    if (!validation.valid) {
      throw new Error(validation.errors.join(" "));
    }

    return Chord.fromComponents({
      root: {
        letter: this.intent.rootLetter,
        accidental: accidentalToSpellingValue(this.intent.accidental),
      },
      quality: this.intent.quality,
      extension: this.intent.extension ?? "none",
      alterations: this.intent.alterations ?? [],
      bass: this.intent.bass
        ? {
            letter: this.intent.bass.letter,
            accidental: accidentalToSpellingValue(this.intent.bass.accidental),
          }
        : undefined,
    });
  }
}
