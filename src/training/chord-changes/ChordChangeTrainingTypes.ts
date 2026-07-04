import { Chord } from "../../music/Chord";
import { ChordTrainingAttempt } from "../ChordTrainingTypes";

export type ChordChangeTrainingStatus = "idle" | "waiting-first-chord" | "running" | "completed";

export interface ChordChangeTarget {
  readonly chord: Chord;
  readonly label: string;
}

export interface ChordChangeSequence {
  readonly id: string;
  readonly label: string;
  readonly targets: readonly ChordChangeTarget[];
}

export interface ChordTransitionResult {
  readonly from: ChordChangeTarget;
  readonly to: ChordChangeTarget;
  readonly durationMs: number;
  readonly incorrectAttempts: number;
}

export interface ChordChangeTrainingSummary {
  readonly totalTimeMs: number;
  readonly averageTransitionMs: number;
  readonly fastestTransition: ChordTransitionResult | null;
  readonly slowestTransition: ChordTransitionResult | null;
  readonly totalIncorrectAttempts: number;
  /**
   * Accuracy formula:
   * correct chords / (correct chords + incorrect stabilized attempts).
   */
  readonly accuracy: number;
}

export interface ChordChangeTrainingState {
  readonly status: ChordChangeTrainingStatus;
  readonly sequence: readonly ChordChangeTarget[];
  readonly currentIndex: number;
  readonly currentTarget: ChordChangeTarget | null;
  readonly previousTarget: ChordChangeTarget | null;
  readonly nextTarget: ChordChangeTarget | null;
  readonly transitions: readonly ChordTransitionResult[];
  readonly currentAttempt: ChordTrainingAttempt | null;
  readonly summary: ChordChangeTrainingSummary | null;
  readonly currentTransitionStartedAt: number | null;
  readonly totalIncorrectAttempts: number;
}

export type ChordChangeTrainingListener = (state: ChordChangeTrainingState) => void;
