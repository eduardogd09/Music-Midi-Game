import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS } from "../playground/State";
import { MusicWorkspace } from "./MusicWorkspace";

describe("MusicWorkspace", () => {
  it("updates notes and emits events", () => {
    const workspace = new MusicWorkspace(DEFAULT_INPUTS);
    const events: string[] = [];
    workspace.subscribe((event) => events.push(event.type));

    workspace.setNotes("E G C");

    expect(workspace.getCurrentChord()?.toSymbol()).toBe("C/E");
    expect(events).toContain("NotesChanged");
    expect(events).toContain("SnapshotChanged");
  });

  it("updates key context and recomputes analysis", () => {
    const workspace = new MusicWorkspace(DEFAULT_INPUTS);

    workspace.setKey({
      keyTonicLetter: "C",
      keyAccidental: "natural",
      keyMode: "major",
    });

    expect(workspace.getCurrentKey()?.name).toBe("C Major");
    expect(workspace.getAnalysis().chordFunction).toBe("tonic");
    expect(workspace.getAnalysis().tonal?.harmonicFunction).toBe("tonic");
  });

  it("captures immutable snapshots with history metadata", () => {
    const workspace = new MusicWorkspace(DEFAULT_INPUTS);

    workspace.setNotes("C E G");
    const snapshot = workspace.getSnapshot();

    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(snapshot.historySize).toBe(1);
    expect(workspace.getHistory()).toHaveLength(1);
    expect(workspace.getHistory()[0].type).toBe("NotesChanged");
  });

  it("stores preferences and exercise placeholders", () => {
    const workspace = new MusicWorkspace(DEFAULT_INPUTS);

    workspace.setPreferences({
      showDoubleAccidentals: false,
      accidentalPreference: "sharps",
    });
    workspace.setExerciseContext({
      currentExercise: "Chord Trainer",
      difficulty: "intermediate",
    });

    const snapshot = workspace.getSnapshot();

    expect(snapshot.preferences.showDoubleAccidentals).toBe(false);
    expect(snapshot.preferences.accidentalPreference).toBe("sharps");
    expect(snapshot.exercise.currentExercise).toBe("Chord Trainer");
    expect(snapshot.exercise.difficulty).toBe("intermediate");
  });
});
