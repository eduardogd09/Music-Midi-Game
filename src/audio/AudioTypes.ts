export type OscillatorWaveform = "sine" | "triangle" | "square" | "sawtooth";

export interface AudioSettings {
  readonly enabled: boolean;
  readonly masterVolume: number;
  readonly waveform: OscillatorWaveform;
  readonly attackMs: number;
  readonly releaseMs: number;
}

export interface AudioNoteOn {
  readonly noteNumber: number;
  readonly velocity: number;
  readonly channel: number;
  readonly timestamp: number;
}

export interface AudioNoteOff {
  readonly noteNumber: number;
  readonly channel: number;
  readonly timestamp: number;
}

export interface AudioEngineState {
  readonly initialized: boolean;
  readonly enabled: boolean;
  readonly contextState: AudioContextState | "closed" | "uninitialized";
  readonly masterVolume: number;
}

export interface AudioControllerState extends AudioEngineState {
  readonly waveform: OscillatorWaveform;
  readonly activeVoiceCount: number;
  readonly errorMessage: string | null;
}

export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime(value: number, endTime: number): void;
  cancelScheduledValues(startTime: number): void;
}

export interface GainNodeLike {
  readonly gain: AudioParamLike;
  connect(destination: unknown): unknown;
  disconnect(): void;
}

export interface OscillatorNodeLike {
  readonly frequency: AudioParamLike;
  type: OscillatorWaveform;
  connect(destination: unknown): unknown;
  start(when?: number): void;
  stop(when?: number): void;
  disconnect(): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly destination: unknown;
  readonly state: AudioContextState;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorNodeLike;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export type AudioContextFactory = () => AudioContextLike;
