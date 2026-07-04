import { describe, expect, it } from "vitest";
import { ChordBuilder } from "./ChordBuilder";

describe("ChordBuilder", () => {
  it("builds chords from user intention without UI string concatenation", () => {
    const chord = new ChordBuilder()
      .setRoot("A")
      .setAccidental("flat")
      .setQuality("major")
      .setExtension("maj7")
      .build({ mode: "free" });

    expect(chord.toSymbol()).toBe("Abmaj7");
  });

  it("builds free-mode slash chords", () => {
    const chord = new ChordBuilder()
      .setRoot("C")
      .setQuality("major")
      .setBass("F")
      .build({ mode: "free" });

    expect(chord.toSymbol()).toBe("C/F");
  });

  it("supports double accidentals in free mode", () => {
    const chord = new ChordBuilder()
      .setRoot("F")
      .setAccidental("double-sharp")
      .setQuality("major")
      .setExtension("maj7")
      .build({ mode: "free" });

    expect(chord.toSymbol()).toBe("F##maj7");
  });

  it("rejects educational slash chords when bass does not belong to the chord", () => {
    expect(() =>
      new ChordBuilder().setRoot("C").setQuality("major").setBass("F").build({
        mode: "educational",
        level: "intermediate",
      }),
    ).toThrow("Slash bass must belong to the chord");
  });
});
