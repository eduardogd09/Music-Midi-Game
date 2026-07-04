import { Chord } from "../music/Chord";
import { Note } from "../music/Note";
import { ChordTrainingEvaluator } from "./ChordTrainingEvaluator";
import {
  ChordTrainingListener,
  ChordTrainingState,
  ChordTrainingTarget,
  INITIAL_CHORD_TRAINING_SYMBOLS,
} from "./ChordTrainingTypes";

export interface ChordTrainingSessionOptions {
  readonly targets?: readonly ChordTrainingTarget[];
  readonly now?: () => number;
}

const INITIAL_STATE: ChordTrainingState = {
  status: "idle",
  target: null,
  lastAttempt: null,
  score: 0,
  streak: 0,
  completedExercises: 0,
};

export class ChordTrainingSession {
  private readonly targets: readonly ChordTrainingTarget[];
  private readonly now: () => number;
  private readonly listeners = new Set<ChordTrainingListener>();
  private readonly evaluator = new ChordTrainingEvaluator();
  private state: ChordTrainingState = INITIAL_STATE;
  private targetIndex = 0;
  private startedAt: number | null = null;

  constructor(options: ChordTrainingSessionOptions = {}) {
    this.targets = options.targets ?? INITIAL_CHORD_TRAINING_SYMBOLS.map((symbol) => targetFromSymbol(symbol));
    this.now = options.now ?? (() => Date.now());
  }

  start(): void {
    this.targetIndex = 0;
    this.setTarget(this.targets[this.targetIndex].chord);
    this.state = {
      ...INITIAL_STATE,
      status: "waiting",
      target: this.targets[this.targetIndex],
    };
    this.startedAt = this.now();
    this.emit();
  }

  setTarget(chord: Chord): void {
    const existingIndex = this.targets.findIndex((target) => target.chord.toSymbol() === chord.toSymbol());
    const target = existingIndex >= 0 ? this.targets[existingIndex] : { chord, label: chord.toSymbol() };

    if (existingIndex >= 0) {
      this.targetIndex = existingIndex;
    }

    this.state = {
      ...this.state,
      status: "waiting",
      target,
      lastAttempt: null,
    };
    this.startedAt = this.now();
    this.emit();
  }

  submitNotes(notes: readonly Note[]): void {
    if (!this.state.target || this.state.status === "idle" || this.state.status === "completed") {
      return;
    }

    if (notes.length === 0) {
      if (this.state.status !== "correct") {
        this.state = { ...this.state, status: "waiting", lastAttempt: null };
        this.emit();
      }
      return;
    }

    if (this.state.status === "correct") {
      return;
    }

    const responseTimeMs = this.startedAt === null ? null : this.now() - this.startedAt;
    const attempt = this.evaluator.evaluate(this.state.target.chord, notes, responseTimeMs);

    if (attempt.isCorrect) {
      this.state = {
        ...this.state,
        status: "correct",
        lastAttempt: attempt,
        score: this.state.score + 1,
        streak: this.state.streak + 1,
        completedExercises: this.state.completedExercises + 1,
      };
    } else {
      this.state = {
        ...this.state,
        status: "incorrect",
        lastAttempt: attempt,
        streak: 0,
      };
    }

    this.emit();
  }

  next(): void {
    if (this.targets.length === 0) {
      this.state = { ...this.state, status: "completed", target: null, lastAttempt: null };
      this.emit();
      return;
    }

    this.targetIndex = (this.targetIndex + 1) % this.targets.length;
    this.state = {
      ...this.state,
      status: "waiting",
      target: this.targets[this.targetIndex],
      lastAttempt: null,
    };
    this.startedAt = this.now();
    this.emit();
  }

  reset(): void {
    this.state = INITIAL_STATE;
    this.targetIndex = 0;
    this.startedAt = null;
    this.emit();
  }

  getState(): ChordTrainingState {
    return this.state;
  }

  subscribe(listener: ChordTrainingListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }
}

export function targetFromSymbol(symbol: string): ChordTrainingTarget {
  const chord = Chord.fromSymbol(symbol);

  return { chord, label: chord.toSymbol() };
}
