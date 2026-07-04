import { Chord } from "../../music/Chord";
import { Note } from "../../music/Note";
import { ChordTrainingEvaluator } from "../ChordTrainingEvaluator";
import {
  ChordChangeSequence,
  ChordChangeTarget,
  ChordChangeTrainingListener,
  ChordChangeTrainingState,
  ChordChangeTrainingSummary,
  ChordTransitionResult,
} from "./ChordChangeTrainingTypes";

export interface ChordChangeTrainingSessionOptions {
  readonly now?: () => number;
}

const INITIAL_STATE: ChordChangeTrainingState = {
  status: "idle",
  sequence: [],
  currentIndex: 0,
  currentTarget: null,
  previousTarget: null,
  nextTarget: null,
  transitions: [],
  currentAttempt: null,
  summary: null,
  currentTransitionStartedAt: null,
  totalIncorrectAttempts: 0,
};

export const INITIAL_CHORD_CHANGE_SEQUENCES: readonly ChordChangeSequence[] = [
  sequenceFromSymbols("c-am-f-g", ["C", "Am", "F", "G"]),
  sequenceFromSymbols("c-f-g-c", ["C", "F", "G", "C"]),
  sequenceFromSymbols("am-f-c-g", ["Am", "F", "C", "G"]),
  sequenceFromSymbols("dm-g-c-am", ["Dm", "G", "C", "Am"]),
  sequenceFromSymbols("cmaj7-am7-dm7-g7", ["Cmaj7", "Am7", "Dm7", "G7"]),
];

export class ChordChangeTrainingSession {
  private readonly listeners = new Set<ChordChangeTrainingListener>();
  private readonly evaluator = new ChordTrainingEvaluator();
  private readonly now: () => number;
  private state: ChordChangeTrainingState = INITIAL_STATE;
  private firstAcceptedAt: number | null = null;
  private transitionStartedAt: number | null = null;
  private currentIncorrectAttempts = 0;
  private correctChordCount = 0;
  private lastAcceptedSignature: string | null = null;

  constructor(options: ChordChangeTrainingSessionOptions = {}) {
    this.now = options.now ?? (() => Date.now());
  }

  start(sequence: readonly ChordChangeTarget[]): void {
    this.firstAcceptedAt = null;
    this.transitionStartedAt = null;
    this.currentIncorrectAttempts = 0;
    this.correctChordCount = 0;
    this.lastAcceptedSignature = null;
    this.state = {
      ...INITIAL_STATE,
      status: sequence.length > 0 ? "waiting-first-chord" : "completed",
      sequence: [...sequence],
      currentTarget: sequence[0] ?? null,
      nextTarget: getNextTarget(sequence, 0),
      summary: sequence.length > 0 ? null : createSummary([], 0, 0),
    };
    this.emit();
  }

  submitNotes(notes: readonly Note[]): void {
    if (!this.state.currentTarget || this.state.status === "idle" || this.state.status === "completed") {
      return;
    }

    if (notes.length === 0) {
      this.state = { ...this.state, currentAttempt: null };
      this.emit();
      return;
    }

    const signature = pitchClassSignature(notes);
    if (signature === this.lastAcceptedSignature) {
      return;
    }

    const attemptStartedAt = this.transitionStartedAt ?? this.firstAcceptedAt ?? this.now();
    const attempt = this.evaluator.evaluate(this.state.currentTarget.chord, notes, this.now() - attemptStartedAt);

    if (!attempt.isCorrect) {
      const shouldCountError = isClearlyWrongAttempt(attempt);
      if (shouldCountError) {
        this.currentIncorrectAttempts += 1;
      }

      this.state = {
        ...this.state,
        currentAttempt: attempt,
        totalIncorrectAttempts: this.state.totalIncorrectAttempts + (shouldCountError ? 1 : 0),
      };
      this.emit();
      return;
    }

    this.acceptCorrectAttempt(attempt, signature);
  }

  reset(): void {
    this.firstAcceptedAt = null;
    this.transitionStartedAt = null;
    this.currentIncorrectAttempts = 0;
    this.correctChordCount = 0;
    this.lastAcceptedSignature = null;
    this.state = INITIAL_STATE;
    this.emit();
  }

  stop(): void {
    this.reset();
  }

  getState(): ChordChangeTrainingState {
    return this.state;
  }

  subscribe(listener: ChordChangeTrainingListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private acceptCorrectAttempt(attempt: ChordChangeTrainingState["currentAttempt"], signature: string): void {
    if (!attempt) {
      return;
    }

    const acceptedAt = this.now();
    const currentTarget = this.state.currentTarget;
    if (!currentTarget) {
      return;
    }

    this.correctChordCount += 1;
    this.lastAcceptedSignature = signature;

    if (this.state.currentIndex === 0) {
      this.firstAcceptedAt = acceptedAt;
      this.transitionStartedAt = acceptedAt;
      this.currentIncorrectAttempts = 0;
      const nextIndex = 1;
      this.state = {
        ...this.state,
        status: nextIndex < this.state.sequence.length ? "running" : "completed",
        currentIndex: nextIndex,
        previousTarget: currentTarget,
        currentTarget: this.state.sequence[nextIndex] ?? null,
        nextTarget: getNextTarget(this.state.sequence, nextIndex),
        currentAttempt: attempt,
        currentTransitionStartedAt: this.transitionStartedAt,
        summary: nextIndex < this.state.sequence.length
          ? null
          : createSummary([], 0, this.state.totalIncorrectAttempts),
      };
      this.emit();
      return;
    }

    const durationMs = this.transitionStartedAt === null ? 0 : acceptedAt - this.transitionStartedAt;
    const transition: ChordTransitionResult = {
      from: this.state.previousTarget ?? this.state.sequence[this.state.currentIndex - 1],
      to: currentTarget,
      durationMs,
      incorrectAttempts: this.currentIncorrectAttempts,
    };
    const transitions = [...this.state.transitions, transition];
    const nextIndex = this.state.currentIndex + 1;
    const completed = nextIndex >= this.state.sequence.length;

    this.currentIncorrectAttempts = 0;
    this.transitionStartedAt = acceptedAt;

    this.state = {
      ...this.state,
      status: completed ? "completed" : "running",
      currentIndex: nextIndex,
      previousTarget: currentTarget,
      currentTarget: completed ? null : this.state.sequence[nextIndex],
      nextTarget: completed ? null : getNextTarget(this.state.sequence, nextIndex),
      transitions,
      currentAttempt: attempt,
      summary: completed
        ? createSummary(transitions, this.correctChordCount, this.state.totalIncorrectAttempts)
        : null,
      currentTransitionStartedAt: completed ? null : this.transitionStartedAt,
    };
    this.emit();
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }
}

export function sequenceFromSymbols(id: string, symbols: readonly string[]): ChordChangeSequence {
  const targets = symbols.map((symbol) => targetFromSymbol(symbol));

  return {
    id,
    label: targets.map((target) => target.label).join(" -> "),
    targets,
  };
}

export function targetFromSymbol(symbol: string): ChordChangeTarget {
  const chord = Chord.fromSymbol(symbol);

  return { chord, label: chord.toSymbol() };
}

function pitchClassSignature(notes: readonly Note[]): string {
  return [...new Set(notes.map((note) => note.pitchClass))]
    .sort((left, right) => left - right)
    .join("-");
}

function getNextTarget(sequence: readonly ChordChangeTarget[], currentIndex: number): ChordChangeTarget | null {
  return sequence[currentIndex + 1] ?? null;
}

function isClearlyWrongAttempt(attempt: NonNullable<ChordChangeTrainingState["currentAttempt"]>): boolean {
  if (attempt.extraPitchClasses.length > 0) {
    return true;
  }

  const playedPitchClassCount = new Set(attempt.playedNotes.map((note) => note.pitchClass)).size;

  return attempt.missingPitchClasses.length > 0 && playedPitchClassCount >= 3;
}

function createSummary(
  transitions: readonly ChordTransitionResult[],
  correctChordCount: number,
  incorrectAttempts: number,
): ChordChangeTrainingSummary {
  const totalTimeMs = transitions.reduce((sum, transition) => sum + transition.durationMs, 0);
  const fastestTransition = transitions.reduce<ChordTransitionResult | null>(
    (fastest, transition) => (!fastest || transition.durationMs < fastest.durationMs ? transition : fastest),
    null,
  );
  const slowestTransition = transitions.reduce<ChordTransitionResult | null>(
    (slowest, transition) => (!slowest || transition.durationMs > slowest.durationMs ? transition : slowest),
    null,
  );
  const denominator = correctChordCount + incorrectAttempts;

  return {
    totalTimeMs,
    averageTransitionMs: transitions.length === 0 ? 0 : totalTimeMs / transitions.length,
    fastestTransition,
    slowestTransition,
    totalIncorrectAttempts: incorrectAttempts,
    accuracy: denominator === 0 ? 1 : correctChordCount / denominator,
  };
}
