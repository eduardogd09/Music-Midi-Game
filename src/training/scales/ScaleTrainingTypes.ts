import { Note } from "../../music/Note";
import { Scale } from "../../music/Scale";

export type ScaleDirection = "ascending" | "descending" | "ascending-descending";
export type ScaleTrainingStatus = "idle" | "waiting" | "running" | "completed";

export interface ScaleTrainingTarget {
  readonly scale: Scale;
  readonly startOctave: number;
  readonly octaves: number;
  readonly direction: ScaleDirection;
  readonly expectedNotes: readonly Note[];
}

export interface ScaleTrainingOption {
  readonly id: string;
  readonly label: string;
  readonly scale: Scale;
}

export interface ScaleNoteAttempt {
  readonly expectedNote: Note;
  readonly playedNote: Note;
  readonly correct: boolean;
  readonly timestamp: number;
  readonly intervalFromPreviousMs: number | null;
}

export interface ScaleTrainingSummary {
  readonly totalTimeMs: number;
  readonly correctNotes: number;
  readonly incorrectNotes: number;
  readonly accuracy: number;
  readonly averageIntervalMs: number | null;
  /**
   * Timing consistency formula:
   * max(0, 100 * (1 - mean absolute interval deviation / average interval)).
   */
  readonly timingConsistency: number | null;
}

export interface ScaleTrainingState {
  readonly status: ScaleTrainingStatus;
  readonly target: ScaleTrainingTarget | null;
  readonly currentIndex: number;
  readonly attempts: readonly ScaleNoteAttempt[];
  readonly lastPlayedNote: Note | null;
  readonly summary: ScaleTrainingSummary | null;
}

export type ScaleTrainingListener = (state: ScaleTrainingState) => void;
