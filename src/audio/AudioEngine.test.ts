import { describe, expect, it } from "vitest";
import { AudioEngine, midiNoteToFrequency } from "./AudioEngine";
import { AudioContextLike, AudioParamLike, GainNodeLike, OscillatorNodeLike } from "./AudioTypes";

describe("midiNoteToFrequency", () => {
  it("converts MIDI 69 to 440 Hz", () => {
    expect(midiNoteToFrequency(69)).toBe(440);
  });

  it("converts MIDI 60 to approximately 261.63 Hz", () => {
    expect(midiNoteToFrequency(60)).toBeCloseTo(261.63, 2);
  });

  it("accepts valid MIDI limits", () => {
    expect(midiNoteToFrequency(0)).toBeGreaterThan(0);
    expect(midiNoteToFrequency(127)).toBeGreaterThan(0);
  });

  it("rejects invalid MIDI note numbers", () => {
    expect(() => midiNoteToFrequency(-1)).toThrow(RangeError);
    expect(() => midiNoteToFrequency(128)).toThrow(RangeError);
    expect(() => midiNoteToFrequency(60.5)).toThrow(RangeError);
  });
});

describe("AudioEngine", () => {
  it("creates a single context", async () => {
    let created = 0;
    const engine = new AudioEngine(() => {
      created += 1;
      return new FakeAudioContext();
    });

    await engine.initialize();
    await engine.initialize();

    expect(created).toBe(1);
    expect(engine.getState().initialized).toBe(true);
  });

  it("resumes and suspends the context", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioEngine(() => context);

    await engine.setEnabled(true);
    expect(context.state).toBe("running");
    expect(engine.getState().enabled).toBe(true);

    await engine.setEnabled(false);
    expect(context.state).toBe("suspended");
    expect(engine.getState().enabled).toBe(false);
  });

  it("clamps volume between 0 and 1", async () => {
    const engine = new AudioEngine(() => new FakeAudioContext());

    await engine.initialize();
    engine.setVolume(2);
    expect(engine.getState().masterVolume).toBe(1);
    engine.setVolume(-1);
    expect(engine.getState().masterVolume).toBe(0);
  });

  it("disposes the context", async () => {
    const context = new FakeAudioContext();
    const engine = new AudioEngine(() => context);

    await engine.initialize();
    await engine.dispose();

    expect(context.state).toBe("closed");
    expect(engine.getState().initialized).toBe(false);
  });
});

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
