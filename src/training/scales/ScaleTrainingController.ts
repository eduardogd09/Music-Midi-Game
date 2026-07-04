import { Note } from "../../music/Note";
import {
  createScaleTrainingTarget,
  INITIAL_SCALE_TRAINING_OPTIONS,
  ScaleTrainingSession,
} from "./ScaleTrainingSession";
import {
  ScaleDirection,
  ScaleTrainingListener,
  ScaleTrainingOption,
  ScaleTrainingState,
} from "./ScaleTrainingTypes";

export interface ScaleNoteAttackSource {
  onNoteAttack(listener: ScaleNoteAttackListener): () => void;
}

export interface ScaleNoteAttack {
  readonly note: Note;
  readonly timestamp: number;
}

export type ScaleNoteAttackListener = (attack: ScaleNoteAttack) => void;

export interface ScaleTrainingControllerOptions {
  readonly onStartTraining?: () => void;
}

export interface ScaleTrainingConfig {
  readonly scaleId: string;
  readonly direction: ScaleDirection;
  readonly startOctave: number;
  readonly octaves: number;
}

export class ScaleTrainingController {
  private readonly options: ScaleTrainingControllerOptions;
  private readonly scaleOptions: readonly ScaleTrainingOption[];
  private unsubscribeSource: (() => void) | null = null;
  private config: ScaleTrainingConfig;
  private manualError: string | null = null;

  constructor(
    private readonly noteAttackSource: ScaleNoteAttackSource | null,
    private readonly session = new ScaleTrainingSession(),
    options: ScaleTrainingControllerOptions = {},
    scaleOptions: readonly ScaleTrainingOption[] = INITIAL_SCALE_TRAINING_OPTIONS,
  ) {
    this.options = options;
    this.scaleOptions = scaleOptions;
    this.config = {
      scaleId: scaleOptions[0]?.id ?? "",
      direction: "ascending",
      startOctave: 4,
      octaves: 1,
    };
  }

  connect(): void {
    if (this.unsubscribeSource || !this.noteAttackSource) {
      return;
    }

    this.unsubscribeSource = this.noteAttackSource.onNoteAttack((attack) => this.handleNoteAttack(attack));
  }

  disconnect(): void {
    this.unsubscribeSource?.();
    this.unsubscribeSource = null;
  }

  getAvailableScales(): readonly ScaleTrainingOption[] {
    return this.scaleOptions;
  }

  getConfig(): ScaleTrainingConfig {
    return this.config;
  }

  getManualError(): string | null {
    return this.manualError;
  }

  updateConfig(patch: Partial<ScaleTrainingConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  startTraining(): void {
    this.options.onStartTraining?.();
    const scale = this.scaleOptions.find((option) => option.id === this.config.scaleId)?.scale;
    if (!scale) {
      return;
    }

    this.manualError = null;
    this.session.start(
      createScaleTrainingTarget({
        scale,
        direction: this.config.direction,
        startOctave: this.config.startOctave,
        octaves: this.config.octaves,
      }),
    );
  }

  repeat(): void {
    this.startTraining();
  }

  submitManualNote(value: string, timestamp: number = Date.now()): void {
    try {
      this.manualError = null;
      this.session.submitNote(Note.parse(value), timestamp);
    } catch (error) {
      this.manualError = error instanceof Error ? error.message : "Nota invalida.";
    }
  }

  reset(): void {
    this.manualError = null;
    this.session.reset();
  }

  end(): void {
    this.manualError = null;
    this.session.stop();
  }

  getState(): ScaleTrainingState {
    return this.session.getState();
  }

  subscribe(listener: ScaleTrainingListener): () => void {
    return this.session.subscribe(listener);
  }

  private handleNoteAttack(attack: ScaleNoteAttack): void {
    this.session.submitNote(attack.note, attack.timestamp);
  }
}
