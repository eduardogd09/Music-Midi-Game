import { MidiInputChangeCallback, MidiNoteEventCallback } from "../midi/MidiManager";
import { MidiNoteEvent } from "../midi/MidiTypes";
import { AudioEngine } from "./AudioEngine";
import { SynthInstrument } from "./SynthInstrument";
import {
  AudioControllerState,
  OscillatorWaveform,
} from "./AudioTypes";

export interface AudioMidiSource {
  onNoteEvent(callback: MidiNoteEventCallback): () => void;
  onInputChange?(callback: MidiInputChangeCallback): () => void;
}

export type AudioControllerListener = (state: AudioControllerState) => void;

export class AudioController {
  private readonly listeners = new Set<AudioControllerListener>();
  private unsubscribeNotes: (() => void) | null = null;
  private unsubscribeInputChanges: (() => void) | null = null;
  private errorMessage: string | null = null;

  constructor(
    private readonly midiSource: AudioMidiSource,
    private readonly engine = new AudioEngine(),
    private readonly instrument = new SynthInstrument(engine),
  ) {}

  start(): void {
    if (!this.unsubscribeNotes) {
      this.unsubscribeNotes = this.midiSource.onNoteEvent((event) => this.handleMidiEvent(event));
    }

    if (!this.unsubscribeInputChanges) {
      this.unsubscribeInputChanges = this.midiSource.onInputChange?.(() => this.allNotesOff()) ?? null;
    }
  }

  stop(): void {
    this.unsubscribeNotes?.();
    this.unsubscribeNotes = null;
    this.unsubscribeInputChanges?.();
    this.unsubscribeInputChanges = null;
    this.allNotesOff();
  }

  async setEnabled(enabled: boolean): Promise<void> {
    try {
      this.errorMessage = null;
      await this.engine.setEnabled(enabled);
      if (!enabled) {
        this.allNotesOff();
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : String(error);
    }

    this.emit();
  }

  setVolume(value: number): void {
    this.engine.setVolume(value);
    this.emit();
  }

  setWaveform(waveform: OscillatorWaveform): void {
    this.instrument.setWaveform(waveform);
    this.emit();
  }

  allNotesOff(): void {
    this.instrument.allNotesOff();
    this.emit();
  }

  noteOn(noteNumber: number, velocity = 96, channel = 1, timestamp = Date.now()): void {
    if (!this.engine.getState().enabled) {
      return;
    }

    this.instrument.noteOn({ noteNumber, velocity, channel, timestamp });
    this.emit();
  }

  noteOff(noteNumber: number, channel = 1, timestamp = Date.now()): void {
    if (!this.engine.getState().enabled) {
      return;
    }

    this.instrument.noteOff({ noteNumber, channel, timestamp });
    this.emit();
  }

  getState(): AudioControllerState {
    const engineState = this.engine.getState();

    return {
      ...engineState,
      waveform: this.instrument.getWaveform(),
      activeVoiceCount: this.instrument.getActiveVoiceCount(),
      errorMessage: this.errorMessage,
    };
  }

  subscribe(listener: AudioControllerListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private handleMidiEvent(event: MidiNoteEvent): void {
    if (event.type === "note-on") {
      this.noteOn(event.noteNumber, event.velocity, event.channel, event.timestamp);
      return;
    }

    this.noteOff(event.noteNumber, event.channel, event.timestamp);
  }

  private emit(): void {
    const state = this.getState();
    this.listeners.forEach((listener) => listener(state));
  }
}
