import { Key, KeyMode } from "../../music/Key";
import { NoteLetter } from "../../music/Note";
import { accidentalToSpellingValue, DomainAccidental } from "../chord/ChordEducation";

export class KeyBuilder {
  private tonicLetter: NoteLetter = "C";
  private accidental: DomainAccidental = "natural";
  private mode: KeyMode = "major";

  setTonic(letter: NoteLetter): this {
    this.tonicLetter = letter;
    return this;
  }

  setAccidental(accidental: DomainAccidental): this {
    this.accidental = accidental;
    return this;
  }

  setMode(mode: KeyMode): this {
    this.mode = mode;
    return this;
  }

  build(): Key {
    return Key.fromComponents({
      tonic: {
        letter: this.tonicLetter,
        accidental: accidentalToSpellingValue(this.accidental),
      },
      mode: this.mode,
    });
  }
}
