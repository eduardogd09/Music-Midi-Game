import { Note } from "../../music/Note";
import { Scale } from "../../music/Scale";
import { ScaleTrainingEvaluator } from "./ScaleTrainingEvaluator";
import {
  ScaleDirection,
  ScaleNoteAttempt,
  ScaleTrainingListener,
  ScaleTrainingOption,
  ScaleTrainingState,
  ScaleTrainingSummary,
  ScaleTrainingTarget,
} from "./ScaleTrainingTypes";

export interface ScaleTrainingSessionOptions {
  readonly now?: () => number;
  readonly duplicateNoteThresholdMs?: number;
}

const INITIAL_STATE: ScaleTrainingState = {
  status: "idle",
  target: null,
  currentIndex: 0,
  attempts: [],
  lastPlayedNote: null,
  summary: null,
};

export const INITIAL_SCALE_TRAINING_OPTIONS: readonly ScaleTrainingOption[] = [
  scaleOption("c-major", "C Major"),
  scaleOption("g-major", "G Major"),
  scaleOption("d-major", "D Major"),
  scaleOption("f-major", "F Major"),
  scaleOption("bb-major", "Bb Major"),
  scaleOption("a-natural-minor", "A Natural Minor"),
  scaleOption("e-natural-minor", "E Natural Minor"),
  scaleOption("d-natural-minor", "D Natural Minor"),
  scaleOption("a-harmonic-minor", "A Harmonic Minor"),
  scaleOption("e-harmonic-minor", "E Harmonic Minor"),
];

export class ScaleTrainingSession {
  private readonly listeners = new Set<ScaleTrainingListener>();
  private readonly evaluator = new ScaleTrainingEvaluator();
  private readonly now: () => number;
  private readonly duplicateNoteThresholdMs: number;
  private state: ScaleTrainingState = INITIAL_STATE;
  private firstCorrectAt: number | null = null;
  private previousCorrectAt: number | null = null;
  private lastSubmittedNote: Note | null = null;
  private lastSubmittedAt: number | null = null;

  constructor(options: ScaleTrainingSessionOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.duplicateNoteThresholdMs = options.duplicateNoteThresholdMs ?? 20;
  }

  start(target: ScaleTrainingTarget): void {
    this.firstCorrectAt = null;
    this.previousCorrectAt = null;
    this.lastSubmittedNote = null;
    this.lastSubmittedAt = null;
    this.state = {
      ...INITIAL_STATE,
      status: "waiting",
      target,
    };
    this.emit();
  }

  submitNote(note: Note, timestamp: number = this.now()): void {
    if (!this.state.target || this.state.status === "idle" || this.state.status === "completed") {
      return;
    }

    if (this.isImmediateDuplicate(note, timestamp)) {
      return;
    }

    this.lastSubmittedNote = note;
    this.lastSubmittedAt = timestamp;

    const expectedNote = this.state.target.expectedNotes[this.state.currentIndex];
    if (!expectedNote) {
      return;
    }

    const attempt = this.evaluator.evaluateNote({
      expectedNote,
      playedNote: note,
      timestamp,
      previousCorrectTimestamp: this.previousCorrectAt,
    });

    if (!attempt.correct) {
      this.state = {
        ...this.state,
        status: this.firstCorrectAt === null ? "waiting" : "running",
        attempts: [...this.state.attempts, attempt],
        lastPlayedNote: note,
      };
      this.emit();
      return;
    }

    if (this.firstCorrectAt === null) {
      this.firstCorrectAt = timestamp;
    }

    this.previousCorrectAt = timestamp;
    const nextIndex = this.state.currentIndex + 1;
    const completed = nextIndex >= this.state.target.expectedNotes.length;
    const attempts = [...this.state.attempts, attempt];

    this.state = {
      ...this.state,
      status: completed ? "completed" : "running",
      currentIndex: nextIndex,
      attempts,
      lastPlayedNote: note,
      summary: completed ? createSummary(attempts, this.firstCorrectAt, timestamp) : null,
    };
    this.emit();
  }

  reset(): void {
    this.firstCorrectAt = null;
    this.previousCorrectAt = null;
    this.lastSubmittedNote = null;
    this.lastSubmittedAt = null;
    this.state = INITIAL_STATE;
    this.emit();
  }

  stop(): void {
    this.reset();
  }

  getState(): ScaleTrainingState {
    return this.state;
  }

  subscribe(listener: ScaleTrainingListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private isImmediateDuplicate(note: Note, timestamp: number): boolean {
    return (
      this.lastSubmittedNote !== null &&
      this.lastSubmittedAt !== null &&
      this.lastSubmittedNote.equals(note) &&
      timestamp - this.lastSubmittedAt <= this.duplicateNoteThresholdMs
    );
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }
}

export function createScaleTrainingTarget(params: {
  readonly scale: Scale;
  readonly startOctave: number;
  readonly octaves: number;
  readonly direction: ScaleDirection;
}): ScaleTrainingTarget {
  return new ScaleTrainingEvaluator().createTarget(params);
}

function scaleOption(id: string, symbol: string): ScaleTrainingOption {
  const scale = Scale.fromSymbol(symbol);

  return { id, label: scale.toString(), scale };
}

function createSummary(
  attempts: readonly ScaleNoteAttempt[],
  firstCorrectAt: number | null,
  completedAt: number,
): ScaleTrainingSummary {
  const correctAttempts = attempts.filter((attempt) => attempt.correct);
  const incorrectAttempts = attempts.filter((attempt) => !attempt.correct);
  const intervals = correctAttempts
    .map((attempt) => attempt.intervalFromPreviousMs)
    .filter((interval): interval is number => interval !== null);
  const averageIntervalMs =
    intervals.length === 0 ? null : intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;

  return {
    totalTimeMs: firstCorrectAt === null ? 0 : completedAt - firstCorrectAt,
    correctNotes: correctAttempts.length,
    incorrectNotes: incorrectAttempts.length,
    accuracy: attempts.length === 0 ? 1 : correctAttempts.length / attempts.length,
    averageIntervalMs,
    timingConsistency: calculateTimingConsistency(intervals, averageIntervalMs),
  };
}

function calculateTimingConsistency(intervals: readonly number[], averageIntervalMs: number | null): number | null {
  if (averageIntervalMs === null) {
    return null;
  }

  if (intervals.length < 2 || averageIntervalMs === 0) {
    return 100;
  }

  const meanAbsoluteDeviation =
    intervals.reduce((sum, interval) => sum + Math.abs(interval - averageIntervalMs), 0) / intervals.length;

  return Math.max(0, 100 * (1 - meanAbsoluteDeviation / averageIntervalMs));
}
