import { afterEach, describe, expect, it } from "vitest";
import { MidiInputChangeCallback, MidiNoteEventCallback } from "../midi/MidiManager";
import { MidiNoteEvent } from "../midi/MidiTypes";
import { AudioController } from "./AudioController";
import { AudioEngine } from "./AudioEngine";
import { SynthInstrument } from "./SynthInstrument";
import { AudioContextLike, AudioParamLike, GainNodeLike, OscillatorNodeLike } from "./AudioTypes";
import { vi } from "vitest";

describe("AudioController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("forwards Note On and Note Off when enabled", async () => {
    vi.useFakeTimers();
    const { source, controller } = setup();

    controller.start();
    await controller.setEnabled(true);
    source.emit(noteOn(60));

    expect(controller.getState().activeVoiceCount).toBe(1);

    source.emit(noteOff(60));
    vi.advanceTimersByTime(120);

    expect(controller.getState().activeVoiceCount).toBe(0);
  });

  it("ignores MIDI events while disabled", () => {
    const { source, controller } = setup();

    controller.start();
    source.emit(noteOn(60));

    expect(controller.getState().activeVoiceCount).toBe(0);
  });

  it("stop removes the MIDI subscription", async () => {
    const { source, controller } = setup();

    controller.start();
    await controller.setEnabled(true);
    controller.stop();
    source.emit(noteOn(60));

    expect(controller.getState().activeVoiceCount).toBe(0);
  });

  it("input changes call allNotesOff", async () => {
    vi.useFakeTimers();
    const { source, controller } = setup();

    controller.start();
    await controller.setEnabled(true);
    source.emit(noteOn(60));
    source.emitInputChange();
    vi.advanceTimersByTime(120);

    expect(controller.getState().activeVoiceCount).toBe(0);
  });

  it("updates volume and waveform", async () => {
    const { controller } = setup();

    await controller.setEnabled(true);
    controller.setVolume(0.75);
    controller.setWaveform("triangle");

    expect(controller.getState()).toMatchObject({
      masterVolume: 0.75,
      waveform: "triangle",
    });
  });
});

class FakeMidiSource {
  private readonly noteCallbacks = new Set<MidiNoteEventCallback>();
  private readonly inputCallbacks = new Set<MidiInputChangeCallback>();

  onNoteEvent(callback: MidiNoteEventCallback): () => void {
    this.noteCallbacks.add(callback);

    return () => {
      this.noteCallbacks.delete(callback);
    };
  }

  onInputChange(callback: MidiInputChangeCallback): () => void {
    this.inputCallbacks.add(callback);

    return () => {
      this.inputCallbacks.delete(callback);
    };
  }

  emit(event: MidiNoteEvent): void {
    this.noteCallbacks.forEach((callback) => callback(event));
  }

  emitInputChange(): void {
    this.inputCallbacks.forEach((callback) => callback([]));
  }
}

function setup(): { readonly source: FakeMidiSource; readonly controller: AudioController } {
  const source = new FakeMidiSource();
  const engine = new AudioEngine(() => new FakeAudioContext());
  const instrument = new SynthInstrument(engine);
  const controller = new AudioController(source, engine, instrument);

  return { source, controller };
}

function noteOn(noteNumber: number): MidiNoteEvent {
  return {
    type: "note-on",
    noteNumber,
    velocity: 90,
    channel: 1,
    timestamp: 0,
  };
}

function noteOff(noteNumber: number): MidiNoteEvent {
  return {
    type: "note-off",
    noteNumber,
    velocity: 0,
    channel: 1,
    timestamp: 100,
  };
}

class FakeParam implements AudioParamLike {
  value = 0;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(value: number): void {
    this.value = value;
  }
  cancelScheduledValues(): void {}
}

class FakeGain implements GainNodeLike {
  readonly gain = new FakeParam();
  connect(): unknown {
    return undefined;
  }
  disconnect(): void {}
}

class FakeOscillator implements OscillatorNodeLike {
  readonly frequency = new FakeParam();
  type: OscillatorNodeLike["type"] = "sine";
  connect(): unknown {
    return undefined;
  }
  start(): void {}
  stop(): void {}
  disconnect(): void {}
}

class FakeAudioContext implements AudioContextLike {
  currentTime = 0;
  destination = {};
  state: AudioContextState = "suspended";
  createGain(): GainNodeLike {
    return new FakeGain();
  }
  createOscillator(): OscillatorNodeLike {
    return new FakeOscillator();
  }
  async resume(): Promise<void> {
    this.state = "running";
  }
  async suspend(): Promise<void> {
    this.state = "suspended";
  }
  async close(): Promise<void> {
    this.state = "closed";
  }
}
