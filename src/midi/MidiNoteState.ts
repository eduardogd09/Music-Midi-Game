import { ActiveMidiNote, MidiNoteEvent } from "./MidiTypes";

export class MidiNoteState {
  private readonly activeNotes = new Map<string, ActiveMidiNote>();

  noteOn(event: MidiNoteEvent): void {
    this.activeNotes.set(keyFor(event), {
      noteNumber: event.noteNumber,
      velocity: event.velocity,
      channel: event.channel,
      startedAt: event.timestamp,
    });
  }

  noteOff(event: MidiNoteEvent): void {
    this.activeNotes.delete(keyFor(event));
  }

  getActiveNotes(): readonly ActiveMidiNote[] {
    return [...this.activeNotes.values()].sort(
      (left, right) => left.noteNumber - right.noteNumber || left.channel - right.channel,
    );
  }

  getActiveNoteNumbers(): readonly number[] {
    return this.getActiveNotes().map((note) => note.noteNumber);
  }

  clear(): void {
    this.activeNotes.clear();
  }
}

function keyFor(event: Pick<MidiNoteEvent, "noteNumber" | "channel">): string {
  return `${event.channel}:${event.noteNumber}`;
}
