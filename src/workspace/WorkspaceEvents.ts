export type WorkspaceEventType =
  | "KeyChanged"
  | "ScaleChanged"
  | "ChordChanged"
  | "NotesChanged"
  | "PreferencesChanged"
  | "ExerciseChanged"
  | "SnapshotChanged";

export interface WorkspaceEvent<TPayload = unknown> {
  readonly type: WorkspaceEventType;
  readonly timestamp: number;
  readonly payload: TPayload;
}

export type WorkspaceListener = (event: WorkspaceEvent) => void;

export class WorkspaceEventBus {
  private readonly listeners = new Set<WorkspaceListener>();

  subscribe(listener: WorkspaceListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: WorkspaceEvent): void {
    this.listeners.forEach((listener) => listener(event));
  }
}
