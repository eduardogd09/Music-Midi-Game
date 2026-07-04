import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { WorkspaceEvent } from "../workspace/WorkspaceEvents";
import { ChordTrainingSession } from "./ChordTrainingSession";
import { ChordTrainingListener, ChordTrainingState } from "./ChordTrainingTypes";

export interface ChordTrainingControllerOptions {
  readonly evaluationDelayMs?: number;
}

export class ChordTrainingController {
  private readonly evaluationDelayMs: number;
  private unsubscribeWorkspace: (() => void) | null = null;
  private pendingEvaluation: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly workspace: MusicWorkspace,
    private readonly session = new ChordTrainingSession(),
    options: ChordTrainingControllerOptions = {},
  ) {
    this.evaluationDelayMs = options.evaluationDelayMs ?? 150;
  }

  connect(): void {
    if (this.unsubscribeWorkspace) {
      return;
    }

    this.unsubscribeWorkspace = this.workspace.subscribe((event) => this.handleWorkspaceEvent(event));
  }

  disconnect(): void {
    this.unsubscribeWorkspace?.();
    this.unsubscribeWorkspace = null;
    this.clearPendingEvaluation();
  }

  startTraining(): void {
    this.session.start();
  }

  next(): void {
    this.session.next();
  }

  reset(): void {
    this.session.reset();
    this.clearPendingEvaluation();
  }

  end(): void {
    this.session.reset();
    this.clearPendingEvaluation();
  }

  getState(): ChordTrainingState {
    return this.session.getState();
  }

  subscribe(listener: ChordTrainingListener): () => void {
    return this.session.subscribe(listener);
  }

  private handleWorkspaceEvent(event: WorkspaceEvent): void {
    if (event.type === "NotesChanged" || event.type === "SnapshotChanged") {
      this.scheduleEvaluation();
    }
  }

  private scheduleEvaluation(): void {
    if (this.session.getState().status === "idle" || this.session.getState().status === "completed") {
      return;
    }

    this.clearPendingEvaluation();
    this.pendingEvaluation = setTimeout(() => {
      this.pendingEvaluation = null;
      this.session.submitNotes(this.workspace.getSnapshot().currentNotes);
    }, this.evaluationDelayMs);
  }

  private clearPendingEvaluation(): void {
    if (this.pendingEvaluation) {
      clearTimeout(this.pendingEvaluation);
      this.pendingEvaluation = null;
    }
  }
}
