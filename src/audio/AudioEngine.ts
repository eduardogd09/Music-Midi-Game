import {
  AudioContextFactory,
  AudioContextLike,
  AudioEngineState,
  GainNodeLike,
} from "./AudioTypes";

export class AudioEngine {
  private context: AudioContextLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private enabled = false;
  private masterVolume = 0.35;

  constructor(private readonly createContext: AudioContextFactory = defaultAudioContextFactory) {}

  async initialize(): Promise<void> {
    if (this.context) {
      return;
    }

    this.context = this.createContext();
    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.context.destination);
  }

  async resume(): Promise<void> {
    await this.initialize();

    if (this.context?.state === "suspended") {
      await this.context.resume();
    }
  }

  async suspend(): Promise<void> {
    if (this.context?.state === "running") {
      await this.context.suspend();
    }
  }

  setVolume(value: number): void {
    this.masterVolume = clamp01(value);

    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  async setEnabled(enabled: boolean): Promise<void> {
    this.enabled = enabled;

    if (enabled) {
      await this.resume();
      return;
    }

    await this.suspend();
  }

  getDestination(): GainNodeLike | null {
    return this.masterGain;
  }

  getCurrentTime(): number {
    return this.context?.currentTime ?? 0;
  }

  createOscillator(): ReturnType<AudioContextLike["createOscillator"]> {
    if (!this.context) {
      throw new Error("AudioEngine must be initialized before creating oscillators.");
    }

    return this.context.createOscillator();
  }

  createGain(): GainNodeLike {
    if (!this.context) {
      throw new Error("AudioEngine must be initialized before creating gain nodes.");
    }

    return this.context.createGain();
  }

  getState(): AudioEngineState {
    return {
      initialized: this.context !== null,
      enabled: this.enabled,
      contextState: this.context?.state ?? "uninitialized",
      masterVolume: this.masterVolume,
    };
  }

  async dispose(): Promise<void> {
    this.masterGain?.disconnect();
    this.masterGain = null;

    if (this.context && this.context.state !== "closed") {
      await this.context.close();
    }

    this.context = null;
    this.enabled = false;
  }
}

export function midiNoteToFrequency(noteNumber: number): number {
  if (!Number.isInteger(noteNumber) || noteNumber < 0 || noteNumber > 127) {
    throw new RangeError("MIDI note number must be an integer between 0 and 127.");
  }

  return 440 * 2 ** ((noteNumber - 69) / 12);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(1, Math.max(0, value));
}

function defaultAudioContextFactory(): AudioContextLike {
  const AudioContextConstructor = window.AudioContext ?? window.webkitAudioContext;

  if (!AudioContextConstructor) {
    throw new Error("Este navegador nao oferece suporte a Web Audio API.");
  }

  return new AudioContextConstructor() as unknown as AudioContextLike;
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
