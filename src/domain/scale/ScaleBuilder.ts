import { NoteLetter } from "../../music/Note";
import { Scale, ScaleMode } from "../../music/Scale";
import { accidentalToSpellingValue, DomainAccidental } from "../chord/ChordEducation";

export class ScaleBuilder {
  private rootLetter: NoteLetter = "C";
  private accidental: DomainAccidental = "natural";
  private mode: ScaleMode = "major";

  setRoot(letter: NoteLetter): this {
    this.rootLetter = letter;
    return this;
  }

  setAccidental(accidental: DomainAccidental): this {
    this.accidental = accidental;
    return this;
  }

  setMode(mode: ScaleMode): this {
    this.mode = mode;
    return this;
  }

  build(): Scale {
    return Scale.fromComponents({
      root: {
        letter: this.rootLetter,
        accidental: accidentalToSpellingValue(this.accidental),
      },
      name: this.mode,
    });
  }
}
