import { MidiMessageEventLike, MidiNoteEvent } from "./MidiTypes";

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const STATUS_MASK = 0xf0;
const CHANNEL_MASK = 0x0f;

export class MidiMessageParser {
  parse(message: MidiMessageEventLike): MidiNoteEvent | null {
    const bytes = Array.from(message.data);

    if (bytes.length < 3 || bytes.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) {
      return null;
    }

    const [status, noteNumber, velocity] = bytes;
    const command = status & STATUS_MASK;

    if (noteNumber < 0 || noteNumber > 127 || velocity < 0 || velocity > 127) {
      return null;
    }

    if (command !== NOTE_ON && command !== NOTE_OFF) {
      return null;
    }

    return {
      type: command === NOTE_OFF || velocity === 0 ? "note-off" : "note-on",
      noteNumber,
      velocity,
      channel: (status & CHANNEL_MASK) + 1,
      timestamp: message.timeStamp ?? Date.now(),
    };
  }
}
