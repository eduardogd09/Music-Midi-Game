import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioEngine } from "./AudioEngine";
import { SynthInstrument } from "./SynthInstrument";
import { AudioContextLike, AudioParamLike, GainNodeLike, OscillatorNodeLike } from "./AudioTypes";

describe("SynthInstrument", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates a voice on Note On and releases it on Note Off", async () => {
    vi.useFakeTimers();
    const { engine, instrument } = await setup();

    instrument.noteOn({ noteNumber: 60, velocity: 100, channel: 1, timestamp: 0 });
    expect(instrument.getActiveVoiceCount()).toBe(1);

    instrument.noteOff({ noteNumber: 60, channel: 1, timestamp: 100 });
    vi.advanceTimersByTime(120);

    expect(instrument.getActiveVoiceCount()).toBe(0);
    expect(engine.getState().initialized).toBe(true);
  });

  it("allows multiple simultaneous notes", async () => {
    const { instrument } = await setup();

    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 0 });
    instrument.noteOn({ noteNumber: 64, velocity: 90, channel: 1, timestamp: 0 });
    instrument.noteOn({ noteNumber: 67, velocity: 90, channel: 1, timestamp: 0 });

    expect(instrument.getActiveVoiceCount()).toBe(3);
  });

  it("keeps the same note in different channels separately", async () => {
    const { instrument } = await setup();

    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 0 });
    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 2, timestamp: 0 });

    expect(instrument.getActiveVoiceCount()).toBe(2);
  });

  it("replaces a repeated note in the same channel", async () => {
    const { instrument } = await setup();

    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 0 });
    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 10 });

    expect(instrument.getActiveVoiceCount()).toBe(1);
  });

  it("turns all notes off", async () => {
    vi.useFakeTimers();
    const { instrument } = await setup();

    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 0 });
    instrument.noteOn({ noteNumber: 64, velocity: 90, channel: 1, timestamp: 0 });
    instrument.allNotesOff();
    vi.advanceTimersByTime(120);

    expect(instrument.getActiveVoiceCount()).toBe(0);
  });

  it("uses the selected waveform for new voices", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioEngine(() => context);
    await engine.initialize();
    const instrument = new SynthInstrument(engine);

    instrument.setWaveform("sawtooth");
    instrument.noteOn({ noteNumber: 60, velocity: 90, channel: 1, timestamp: 0 });

    expect(context.oscillators[0].type).toBe("sawtooth");
  });
});

async function setup(): Promise<{ readonly engine: AudioEngine; readonly instrument: SynthInstrument }> {
  const engine = new AudioEngine(() => new FakeAudioContext());
  await engine.initialize();

  return { engine, instrument: new SynthInstrument(engine) };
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
  readonly oscillators: FakeOscillator[] = [];
  currentTime = 0;
  destination = {};
  state: AudioContextState = "running";
  createGain(): GainNodeLike {
    return new FakeGain();
  }
  createOscillator(): OscillatorNodeLike {
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    return oscillator;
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
