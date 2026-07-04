import { Chord } from "../music/Chord";
import { Note } from "../music/Note";

export type TrainingStatus = "idle" | "waiting" | "correct" | "incorrect" | "completed";

export interface ChordTrainingTarget {
  readonly chord: Chord;
  readonly label: string;
}

export interface ChordTrainingAttempt {
  readonly playedNotes: readonly Note[];
  readonly detectedChord: Chord | null;
  readonly isCorrect: boolean;
  readonly missingPitchClasses: readonly number[];
  readonly extraPitchClasses: readonly number[];
  readonly responseTimeMs: number | null;
  readonly inversion: string | null;
  readonly ignoredDuplicateCount: number;
}

export interface ChordTrainingState {
  readonly status: TrainingStatus;
  readonly target: ChordTrainingTarget | null;
  readonly lastAttempt: ChordTrainingAttempt | null;
  readonly score: number;
  readonly streak: number;
  readonly completedExercises: number;
}

export type ChordTrainingListener = (state: ChordTrainingState) => void;

export const INITIAL_CHORD_TRAINING_SYMBOLS = [
  "C",
  "F",
  "G",
  "Am",
  "Dm",
  "Em",
  "Cmaj7",
  "Fmaj7",
  "G7",
  "Am7",
  "Dm7",
  "Em7",
] as const;
