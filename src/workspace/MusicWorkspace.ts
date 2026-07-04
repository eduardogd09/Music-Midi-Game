import { PlaygroundDomain, PlaygroundIntent } from "../domain/playground/PlaygroundDomain";
import { Note } from "../music/Note";
import { WorkspaceEventBus, WorkspaceListener } from "./WorkspaceEvents";
import { WorkspaceHistory, WorkspaceHistoryEntry } from "./WorkspaceHistory";
import {
  WorkspaceExerciseContext,
  WorkspacePreferences,
  WorkspaceSnapshot,
} from "./WorkspaceSnapshot";
import { DEFAULT_WORKSPACE_PREFERENCES, WorkspaceStore } from "./WorkspaceStore";

export class MusicWorkspace {
  private readonly domain: PlaygroundDomain;
  private readonly events: WorkspaceEventBus;
  private readonly history: WorkspaceHistory;
  private readonly store: WorkspaceStore;

  constructor(initialIntent: PlaygroundIntent, preferences: WorkspacePreferences = DEFAULT_WORKSPACE_PREFERENCES) {
    this.domain = new PlaygroundDomain();
    this.events = new WorkspaceEventBus();
    this.history = new WorkspaceHistory();
    this.store = new WorkspaceStore(initialIntent, this.domain, this.events, this.history, preferences);
  }

  subscribe(listener: WorkspaceListener): () => void {
    return this.events.subscribe(listener);
  }

  setKey(patch: Pick<Partial<PlaygroundIntent>, "keyTonicLetter" | "keyAccidental" | "keyMode">): void {
    this.store.updateIntent(patch, "KeyChanged");
  }

  setScale(patch: Pick<Partial<PlaygroundIntent>, "scaleRootLetter" | "scaleAccidental" | "scaleType">): void {
    this.store.updateIntent(patch, "ScaleChanged");
  }

  setChord(
    patch: Pick<
      Partial<PlaygroundIntent>,
      | "chordRootLetter"
      | "chordAccidental"
      | "chordQuality"
      | "chordExtension"
      | "chordAlteration"
      | "chordBassMode"
      | "chordBassLetter"
      | "chordBassAccidental"
    >,
  ): void {
    this.store.updateIntent(patch, "ChordChanged");
  }

  setNotes(notesText: string): void {
    this.store.updateIntent({ notesText }, "NotesChanged");
  }

  setNotesFromMidi(notes: readonly Note[]): void {
    this.setNotes(notes.map((note) => note.toString()).join(" "));
  }

  setEducationLevel(level: PlaygroundIntent["educationLevel"]): void {
    this.store.updateIntent({ educationLevel: level }, "PreferencesChanged");
  }

  setPreferences(patch: Partial<WorkspacePreferences>): void {
    this.store.updatePreferences(patch);
  }

  setExerciseContext(patch: Partial<WorkspaceExerciseContext>): void {
    this.store.updateExercise(patch);
  }

  getCurrentKey(): WorkspaceSnapshot["currentKey"] {
    return this.getSnapshot().currentKey;
  }

  getCurrentChord(): WorkspaceSnapshot["currentChord"] {
    return this.getSnapshot().currentChord;
  }

  getAnalysis(): WorkspaceSnapshot["lastAnalysis"] {
    return this.getSnapshot().lastAnalysis;
  }

  getSnapshot(): WorkspaceSnapshot {
    return this.store.getSnapshot();
  }

  getHistory(): readonly WorkspaceHistoryEntry[] {
    return this.history.all();
  }
}
