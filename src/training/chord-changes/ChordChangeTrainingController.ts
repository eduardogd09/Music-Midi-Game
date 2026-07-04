import { MusicWorkspace } from "../../workspace/MusicWorkspace";
import { WorkspaceEvent } from "../../workspace/WorkspaceEvents";
import {
  ChordChangeTrainingSession,
  INITIAL_CHORD_CHANGE_SEQUENCES,
} from "./ChordChangeTrainingSession";
import {
  ChordChangeSequence,
  ChordChangeTrainingListener,
  ChordChangeTrainingState,
} from "./ChordChangeTrainingTypes";

export interface ChordChangeTrainingControllerOptions {
  readonly evaluationDelayMs?: number;
}

export class ChordChangeTrainingController {
  private readonly evaluationDelayMs: number;
  private readonly sequences: readonly ChordChangeSequence[];
  private selectedSequenceId: string;
  private unsubscribeWorkspace: (() => void) | null = null;
  private pendingEvaluation: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly workspace: MusicWorkspace,
    private readonly session = new ChordChangeTrainingSession(),
    options: ChordChangeTrainingControllerOptions = {},
    sequences: readonly ChordChangeSequence[] = INITIAL_CHORD_CHANGE_SEQUENCES,
  ) {
    this.evaluationDelayMs = options.evaluationDelayMs ?? 150;
    this.sequences = sequences;
    this.selectedSequenceId = sequences[0]?.id ?? "";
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

  getAvailableSequences(): readonly ChordChangeSequence[] {
    return this.sequences;
  }

  getSelectedSequenceId(): string {
    return this.selectedSequenceId;
  }

  selectSequence(sequenceId: string): void {
    if (this.sequences.some((sequence) => sequence.id === sequenceId)) {
      this.selectedSequenceId = sequenceId;
    }
  }

  startTraining(sequenceId: string = this.selectedSequenceId): void {
    this.selectSequence(sequenceId);
    const sequence = this.sequences.find((candidate) => candidate.id === this.selectedSequenceId);
    this.session.start(sequence?.targets ?? []);
  }

  repeat(): void {
    this.startTraining(this.selectedSequenceId);
  }

  reset(): void {
    this.session.reset();
    this.clearPendingEvaluation();
  }

  end(): void {
    this.session.stop();
    this.clearPendingEvaluation();
  }

  getState(): ChordChangeTrainingState {
    return this.session.getState();
  }

  subscribe(listener: ChordChangeTrainingListener): () => void {
    return this.session.subscribe(listener);
  }

  private handleWorkspaceEvent(event: WorkspaceEvent): void {
    if (event.type === "NotesChanged" || event.type === "SnapshotChanged") {
      this.scheduleEvaluation();
    }
  }

  private scheduleEvaluation(): void {
    const status = this.session.getState().status;
    if (status === "idle" || status === "completed") {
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
