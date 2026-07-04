import { PlaygroundDomain, PlaygroundIntent } from "../domain/playground/PlaygroundDomain";
import { AnalysisEngine } from "../music/Analysis";
import { WorkspaceEvent, WorkspaceEventBus, WorkspaceEventType } from "./WorkspaceEvents";
import { WorkspaceHistory } from "./WorkspaceHistory";
import {
  freezeSnapshot,
  WorkspaceAnalysis,
  WorkspaceExerciseContext,
  WorkspacePreferences,
  WorkspaceSnapshot,
} from "./WorkspaceSnapshot";

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  language: "pt-BR",
  showDoubleAccidentals: true,
  educationalMode: true,
  showEnharmonicEquivalents: false,
  theme: "dark",
  notation: "english",
  accidentalPreference: "flats",
};

export class WorkspaceStore {
  private intent: PlaygroundIntent;
  private preferences: WorkspacePreferences;
  private exercise: WorkspaceExerciseContext = {};
  private snapshot: WorkspaceSnapshot;

  constructor(
    initialIntent: PlaygroundIntent,
    private readonly domain: PlaygroundDomain,
    private readonly events: WorkspaceEventBus,
    private readonly history: WorkspaceHistory,
    preferences: WorkspacePreferences = DEFAULT_WORKSPACE_PREFERENCES,
    private readonly analysisEngine = new AnalysisEngine(),
  ) {
    this.intent = initialIntent;
    this.preferences = preferences;
    this.snapshot = this.computeSnapshot();
  }

  getSnapshot(): WorkspaceSnapshot {
    return this.snapshot;
  }

  updateIntent(patch: Partial<PlaygroundIntent>, eventType: WorkspaceEventType): WorkspaceSnapshot {
    this.intent = { ...this.intent, ...patch };
    this.snapshot = this.computeSnapshot();
    this.publish(eventType, patch);

    return this.snapshot;
  }

  updatePreferences(patch: Partial<WorkspacePreferences>): WorkspaceSnapshot {
    this.preferences = { ...this.preferences, ...patch };
    this.snapshot = this.computeSnapshot();
    this.publish("PreferencesChanged", patch);

    return this.snapshot;
  }

  updateExercise(patch: Partial<WorkspaceExerciseContext>): WorkspaceSnapshot {
    this.exercise = { ...this.exercise, ...patch };
    this.snapshot = this.computeSnapshot();
    this.publish("ExerciseChanged", patch);

    return this.snapshot;
  }

  private computeSnapshot(): WorkspaceSnapshot {
    const playground = this.domain.analyze(this.intent);
    const currentKey = playground.builtKey.ok ? playground.builtKey.value : null;
    const currentScale = playground.builtScale.ok ? playground.builtScale.value : null;
    const currentChord = playground.detectedChord ?? (playground.builtChord.ok ? playground.builtChord.value : null);
    const tonal = currentKey && currentChord ? this.analysisEngine.analyzeChord(currentChord, currentKey) : null;
    const lastAnalysis: WorkspaceAnalysis = {
      tonal,
      quality: currentChord?.quality,
      chordFunction: tonal?.harmonicFunction,
      resolution: tonal?.expectedResolution?.toString(),
      playground,
    };

    return freezeSnapshot({
      intent: this.intent,
      currentKey,
      currentScale,
      currentChord,
      currentNotes: playground.parsedNotes,
      lastAnalysis,
      preferences: this.preferences,
      exercise: this.exercise,
      historySize: this.history.size(),
      timestamp: Date.now(),
    });
  }

  private publish(type: WorkspaceEventType, payload: unknown): void {
    const event: WorkspaceEvent = {
      type,
      timestamp: Date.now(),
      payload,
    };

    this.history.record(event, this.snapshot);
    this.snapshot = this.computeSnapshot();
    this.events.emit(event);
    this.events.emit({
      type: "SnapshotChanged",
      timestamp: Date.now(),
      payload: this.snapshot,
    });
  }
}
