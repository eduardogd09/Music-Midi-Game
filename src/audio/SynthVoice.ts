import { midiNoteToFrequency } from "./AudioEngine";
import {
  GainNodeLike,
  OscillatorNodeLike,
  OscillatorWaveform,
} from "./AudioTypes";

export interface SynthVoiceOptions {
  readonly noteNumber: number;
  readonly channel: number;
  readonly velocity: number;
  readonly waveform: OscillatorWaveform;
  readonly attackMs: number;
  readonly releaseMs: number;
  readonly currentTime: () => number;
  readonly createOscillator: () => OscillatorNodeLike;
  readonly createGain: () => GainNodeLike;
  readonly destination: unknown;
  readonly onEnded?: (voice: SynthVoice) => void;
}

export type SynthVoiceStatus = "idle" | "playing" | "releasing" | "stopped";

const VOICE_HEADROOM = 0.22;

export class SynthVoice {
  readonly noteNumber: number;
  readonly channel: number;
  private readonly velocity: number;
  private readonly waveform: OscillatorWaveform;
  private readonly attackMs: number;
  private readonly releaseMs: number;
  private readonly currentTime: () => number;
  private readonly createOscillator: () => OscillatorNodeLike;
  private readonly createGain: () => GainNodeLike;
  private readonly destination: unknown;
  private readonly onEnded?: (voice: SynthVoice) => void;
  private oscillator: OscillatorNodeLike | null = null;
  private gainNode: GainNodeLike | null = null;
  private releaseTimer: ReturnType<typeof setTimeout> | null = null;
  private status: SynthVoiceStatus = "idle";

  constructor(options: SynthVoiceOptions) {
    this.noteNumber = options.noteNumber;
    this.channel = options.channel;
    this.velocity = options.velocity;
    this.waveform = options.waveform;
    this.attackMs = options.attackMs;
    this.releaseMs = options.releaseMs;
    this.currentTime = options.currentTime;
    this.createOscillator = options.createOscillator;
    this.createGain = options.createGain;
    this.destination = options.destination;
    this.onEnded = options.onEnded;
  }

  start(): void {
    if (this.status !== "idle") {
      return;
    }

    const now = this.currentTime();
    const sustainGain = (Math.max(1, Math.min(127, this.velocity)) / 127) * VOICE_HEADROOM;
    const attackEnd = now + this.attackMs / 1000;

    this.oscillator = this.createOscillator();
    this.gainNode = this.createGain();
    this.oscillator.type = this.waveform;
    this.oscillator.frequency.value = midiNoteToFrequency(this.noteNumber);
    this.gainNode.gain.setValueAtTime(0, now);
    this.gainNode.gain.linearRampToValueAtTime(sustainGain, attackEnd);
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.destination);
    this.oscillator.start(now);
    this.status = "playing";
  }

  stop(): void {
    if (this.status === "stopped" || this.status === "idle") {
      return;
    }

    this.status = "releasing";
    const now = this.currentTime();
    const releaseEnd = now + this.releaseMs / 1000;

    this.gainNode?.gain.cancelScheduledValues(now);
    this.gainNode?.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode?.gain.linearRampToValueAtTime(0, releaseEnd);
    this.oscillator?.stop(releaseEnd);

    this.releaseTimer = setTimeout(() => {
      this.dispose();
      this.onEnded?.(this);
    }, this.releaseMs);
  }

  dispose(): void {
    if (this.releaseTimer) {
      clearTimeout(this.releaseTimer);
      this.releaseTimer = null;
    }

    this.oscillator?.disconnect();
    this.gainNode?.disconnect();
    this.oscillator = null;
    this.gainNode = null;
    this.status = "stopped";
  }

  getStatus(): SynthVoiceStatus {
    return this.status;
  }
}
