import { Note } from "../music/Note";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { MidiManager, MidiNoteEventCallback } from "./MidiManager";
import { MidiNoteState } from "./MidiNoteState";
import { MidiNoteEvent } from "./MidiTypes";

type MidiNoteSource = Pick<MidiManager, "onNoteEvent">;
export type MidiWorkspaceListener = () => void;
export interface MidiNoteAttack {
  readonly note: Note;
  readonly timestamp: number;
  readonly velocity: number;
  readonly channel: number;
}
export type MidiNoteAttackListener = (attack: MidiNoteAttack) => void;

export class MidiWorkspaceController {
  private unsubscribe: (() => void) | null = null;
  private readonly listeners = new Set<MidiWorkspaceListener>();
  private readonly noteAttackListeners = new Set<MidiNoteAttackListener>();

  constructor(
    private readonly midiManager: MidiNoteSource,
    private readonly workspace: MusicWorkspace,
    private readonly noteState = new MidiNoteState(),
  ) {}

  start(): void {
    if (this.unsubscribe) {
      return;
    }

    const callback: MidiNoteEventCallback = (event) => this.handleNoteEvent(event);
    this.unsubscribe = this.midiManager.onNoteEvent(callback);
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  clear(): void {
    this.noteState.clear();
    this.workspace.setNotesFromMidi([]);
    this.emitChange();
  }

  getActiveNotes(): ReturnType<MidiNoteState["getActiveNotes"]> {
    return this.noteState.getActiveNotes();
  }

  subscribe(listener: MidiWorkspaceListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  onNoteAttack(listener: MidiNoteAttackListener): () => void {
    this.noteAttackListeners.add(listener);

    return () => {
      this.noteAttackListeners.delete(listener);
    };
  }

  private handleNoteEvent(event: MidiNoteEvent): void {
    if (event.type === "note-on") {
      this.noteState.noteOn(event);
      this.emitNoteAttack({
        note: Note.fromMidiNumber(event.noteNumber),
        timestamp: event.timestamp,
        velocity: event.velocity,
        channel: event.channel,
      });
    } else {
      this.noteState.noteOff(event);
    }

    this.workspace.setNotesFromMidi(
      this.noteState.getActiveNotes().map((activeNote) => Note.fromMidiNumber(activeNote.noteNumber)),
    );
    this.emitChange();
  }

  private emitChange(): void {
    this.listeners.forEach((listener) => listener());
  }

  private emitNoteAttack(attack: MidiNoteAttack): void {
    this.noteAttackListeners.forEach((listener) => listener(attack));
  }
}
