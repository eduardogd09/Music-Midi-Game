import { describe, expect, it } from "vitest";
import { MidiMessageParser } from "./MidiMessageParser";

describe("MidiMessageParser", () => {
  const parser = new MidiMessageParser();

  it("parses Note On messages", () => {
    expect(parser.parse({ data: [0x90, 60, 95], timeStamp: 10 })).toEqual({
      type: "note-on",
      noteNumber: 60,
      velocity: 95,
      channel: 1,
      timestamp: 10,
    });
  });

  it("parses Note Off messages", () => {
    expect(parser.parse({ data: [0x80, 60, 0], timeStamp: 20 })).toEqual({
      type: "note-off",
      noteNumber: 60,
      velocity: 0,
      channel: 1,
      timestamp: 20,
    });
  });

  it("treats Note On with velocity zero as Note Off", () => {
    expect(parser.parse({ data: [0x90, 64, 0], timeStamp: 30 })).toEqual({
      type: "note-off",
      noteNumber: 64,
      velocity: 0,
      channel: 1,
      timestamp: 30,
    });
  });

  it("extracts MIDI channels", () => {
    expect(parser.parse({ data: [0x92, 67, 100], timeStamp: 40 })?.channel).toBe(3);
  });

  it("ignores unsupported messages", () => {
    expect(parser.parse({ data: [0xb0, 64, 127], timeStamp: 50 })).toBeNull();
  });
});
