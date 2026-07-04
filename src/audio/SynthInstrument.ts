import { AudioEngine } from "./AudioEngine";
import {
  AudioNoteOff,
  AudioNoteOn,
  OscillatorWaveform,
} from "./AudioTypes";
import { SynthVoice } from "./SynthVoice";

export class SynthInstrument {
  private readonly voices = new Map<string, SynthVoice>();
  private waveform: OscillatorWaveform = "sine";
  private attackMs = 8;
  private releaseMs = 120;

  constructor(private readonly engine: AudioEngine) {}

  noteOn(event: AudioNoteOn): void {
    const destination = this.engine.getDestination();

    if (!destination) {
      return;
    }

    const key = voiceKey(event.noteNumber, event.channel);
    this.voices.get(key)?.stop();

    const voice = new SynthVoice({
      noteNumber: event.noteNumber,
      channel: event.channel,
      velocity: event.velocity,
      waveform: this.waveform,
      attackMs: this.attackMs,
      releaseMs: this.releaseMs,
      currentTime: () => this.engine.getCurrentTime(),
      createOscillator: () => this.engine.createOscillator(),
      createGain: () => this.engine.createGain(),
      destination,
      onEnded: (endedVoice) => {
        if (this.voices.get(key) === endedVoice) {
          this.voices.delete(key);
        }
      },
    });

    this.voices.set(key, voice);
    voice.start();
  }

  noteOff(event: AudioNoteOff): void {
    this.voices.get(voiceKey(event.noteNumber, event.channel))?.stop();
  }

  allNotesOff(): void {
    this.voices.forEach((voice) => voice.stop());
  }

  setWaveform(waveform: OscillatorWaveform): void {
    this.waveform = waveform;
  }

  setAttack(ms: number): void {
    this.attackMs = Math.max(0, ms);
  }

  setRelease(ms: number): void {
    this.releaseMs = Math.max(0, ms);
  }

  getWaveform(): OscillatorWaveform {
    return this.waveform;
  }

  getActiveVoiceCount(): number {
    return this.voices.size;
  }
}

function voiceKey(noteNumber: number, channel: number): string {
  return `${channel}:${noteNumber}`;
}
