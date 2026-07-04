import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS } from "../playground/State";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { MidiNoteEventCallback } from "./MidiManager";
import { MidiWorkspaceController } from "./MidiWorkspaceController";
import { MidiNoteEvent } from "./MidiTypes";

describe("MidiWorkspaceController", () => {
  it("updates the Workspace on Note On", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(60));

    expect(workspace.getSnapshot().intent.notesText).toBe("C4");
    expect(workspace.getSnapshot().currentNotes.map((note) => note.toString())).toEqual(["C4"]);
  });

  it("removes notes from the Workspace on Note Off", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(60));
    source.emit(noteOn(64));
    source.emit(noteOff(60));

    expect(workspace.getSnapshot().currentNotes.map((note) => note.toString())).toEqual(["E4"]);
  });

  it("recognizes a chord after three active notes", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(60));
    source.emit(noteOn(64));
    source.emit(noteOn(67));

    expect(workspace.getCurrentChord()?.toSymbol()).toBe("C");
  });

  it("preserves the real bass for inversions", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(52));
    source.emit(noteOn(55));
    source.emit(noteOn(60));

    expect(workspace.getSnapshot().intent.notesText).toBe("E3 G3 C4");
    expect(workspace.getCurrentChord()?.toSymbol()).toBe("C/E");
  });

  it("clear removes active notes and clears Workspace notes", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(60));
    controller.clear();

    expect(workspace.getSnapshot().intent.notesText).toBe("");
    expect(workspace.getSnapshot().currentNotes).toEqual([]);
  });

  it("stop removes the MIDI subscription", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    controller.stop();
    source.emit(noteOn(60));

    expect(workspace.getSnapshot().intent.notesText).toBe(DEFAULT_INPUTS.notesText);
  });

  it("events after stop do not alter the Workspace", () => {
    const { source, workspace, controller } = setup();

    controller.start();
    source.emit(noteOn(60));
    controller.stop();
    source.emit(noteOn(64));

    expect(workspace.getSnapshot().intent.notesText).toBe("C4");
  });

  it("emits note attacks only for Note On events", () => {
    const { source, controller } = setup();
    const attacks: string[] = [];

    controller.onNoteAttack((attack) => attacks.push(`${attack.note.toString()} ${attack.velocity}`));
    controller.start();
    source.emit(noteOn(60));
    source.emit(noteOff(60));

    expect(attacks).toEqual(["C4 96"]);
  });

  it("stops emitting note attacks after unsubscribing", () => {
    const { source, controller } = setup();
    const attacks: string[] = [];
    const unsubscribe = controller.onNoteAttack((attack) => attacks.push(attack.note.toString()));

    controller.start();
    unsubscribe();
    source.emit(noteOn(60));

    expect(attacks).toEqual([]);
  });
});

class FakeMidiNoteSource {
  private readonly callbacks = new Set<MidiNoteEventCallback>();

  onNoteEvent(callback: MidiNoteEventCallback): () => void {
    this.callbacks.add(callback);

    return () => {
      this.callbacks.delete(callback);
    };
  }

  emit(event: MidiNoteEvent): void {
    this.callbacks.forEach((callback) => callback(event));
  }
}

function setup(): {
  readonly source: FakeMidiNoteSource;
  readonly workspace: MusicWorkspace;
  readonly controller: MidiWorkspaceController;
} {
  const source = new FakeMidiNoteSource();
  const workspace = new MusicWorkspace(DEFAULT_INPUTS);
  const controller = new MidiWorkspaceController(source, workspace);

  return { source, workspace, controller };
}

function noteOn(noteNumber: number): MidiNoteEvent {
  return {
    type: "note-on",
    noteNumber,
    velocity: 96,
    channel: 1,
    timestamp: noteNumber,
  };
}

function noteOff(noteNumber: number): MidiNoteEvent {
  return {
    type: "note-off",
    noteNumber,
    velocity: 0,
    channel: 1,
    timestamp: noteNumber + 100,
  };
}
