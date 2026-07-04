import { describe, expect, it } from "vitest";
import { MidiNoteEventCallback } from "../../midi/MidiManager";
import { MidiWorkspaceController } from "../../midi/MidiWorkspaceController";
import { MidiInputInfo, MidiNoteEvent } from "../../midi/MidiTypes";
import { DEFAULT_INPUTS } from "../State";
import { MusicWorkspace } from "../../workspace/MusicWorkspace";
import { MidiPanelController } from "./MidiPanelController";

describe("MidiPanelController", () => {
  it("starts in idle state when MIDI is supported", () => {
    const { panel } = setup();

    expect(panel.getState()).toMatchObject({
      supported: true,
      status: "idle",
      selectedInputId: null,
      activeNotes: [],
      errorMessage: null,
    });
  });

  it("reports unsupported browsers", async () => {
    const { panel } = setup({ supported: false });

    await panel.initialize();

    expect(panel.getState().status).toBe("unsupported");
    expect(panel.getState().errorMessage).toContain("nao oferece suporte");
  });

  it("initializes and auto-selects a single device", async () => {
    const { manager, panel } = setup({ inputs: [input("keyboard-1", "Keyboard")] });

    await panel.initialize();

    expect(manager.selectedInputId).toBe("keyboard-1");
    expect(panel.getState()).toMatchObject({
      status: "connected",
      selectedInputId: "keyboard-1",
    });
  });

  it("initializes with no devices", async () => {
    const { panel } = setup({ inputs: [] });

    await panel.initialize();

    expect(panel.getState().status).toBe("no-devices");
    expect(panel.getState().errorMessage).toContain("Nenhum dispositivo MIDI");
  });

  it("handles permission denied", async () => {
    const { panel } = setup({ initializeError: new Error("Permission denied") });

    await panel.initialize();

    expect(panel.getState().status).toBe("permission-denied");
    expect(panel.getState().errorStep).toBe("initialize");
    expect(panel.getState().errorName).toBe("Error");
    expect(panel.getState().errorMessage).toBe("Permission denied");
  });

  it("does not auto-select when multiple inputs exist", async () => {
    const { manager, panel } = setup({
      inputs: [
        input("umc", "UMC204HD 192k MIDI In"),
        input("thru", "Minilab3 DIN THRU"),
        input("hui", "Minilab3 MCU/HUI"),
        input("alv", "Minilab3 ALV"),
        input("midi", "Minilab3 MIDI"),
      ],
    });

    await panel.initialize();

    expect(panel.getState().inputs.map((candidate) => candidate.name)).toEqual([
      "UMC204HD 192k MIDI In",
      "Minilab3 DIN THRU",
      "Minilab3 MCU/HUI",
      "Minilab3 ALV",
      "Minilab3 MIDI",
    ]);
    expect(manager.selectedInputId).toBeNull();
    expect(panel.getState().status).toBe("ready");
  });

  it("selects the fifth input explicitly", async () => {
    const { manager, panel } = setup({
      inputs: [
        input("umc", "UMC204HD 192k MIDI In"),
        input("thru", "Minilab3 DIN THRU"),
        input("hui", "Minilab3 MCU/HUI"),
        input("alv", "Minilab3 ALV"),
        input("midi", "Minilab3 MIDI"),
      ],
    });

    await panel.initialize();
    await panel.selectInput("midi");

    expect(manager.selectedInputId).toBe("midi");
    expect(panel.getState().selectedInputId).toBe("midi");
    expect(panel.getState().status).toBe("connected");
  });

  it("selects a device explicitly", async () => {
    const { manager, panel } = setup({
      inputs: [input("a", "A"), input("b", "B")],
    });

    await panel.initialize();
    await panel.selectInput("b");

    expect(manager.selectedInputId).toBe("b");
    expect(panel.getState().selectedInputId).toBe("b");
    expect(panel.getState().status).toBe("connected");
  });

  it("clears active notes when changing devices", async () => {
    const { source, panel } = setup({
      inputs: [input("a", "A"), input("b", "B")],
    });

    await panel.initialize();
    await panel.selectInput("a");
    source.emit(noteOn(60));
    await panel.selectInput("b");

    expect(panel.getState().activeNotes).toEqual([]);
  });

  it("updates active notes from MIDI events", async () => {
    const { source, panel } = setup({ inputs: [input("keyboard-1", "Keyboard")] });

    await panel.initialize();
    source.emit(noteOn(52, 84));
    source.emit(noteOn(55, 91));
    source.emit(noteOn(60, 87));

    expect(panel.getState().activeNotes.map((note) => `${note.name}:${note.noteNumber}:${note.velocity}`)).toEqual([
      "E3:52:84",
      "G3:55:91",
      "C4:60:87",
    ]);
  });

  it("clears notes without disconnecting the selected input", async () => {
    const { manager, source, panel, audio } = setup({ inputs: [input("keyboard-1", "Keyboard")] });

    await panel.initialize();
    source.emit(noteOn(60));
    panel.clearNotes();

    expect(panel.getState().activeNotes).toEqual([]);
    expect(manager.selectedInputId).toBe("keyboard-1");
    expect(audio.allNotesOffCalls).toBeGreaterThan(0);
  });

  it("disconnects and removes MIDI subscriptions", async () => {
    const { source, workspace, panel, audio } = setup({ inputs: [input("keyboard-1", "Keyboard")] });

    await panel.initialize();
    await panel.disconnect();
    source.emit(noteOn(60));

    expect(source.listenerCount()).toBe(0);
    expect(panel.getState().status).toBe("ready");
    expect(workspace.getSnapshot().intent.notesText).toBe("");
    expect(audio.allNotesOffCalls).toBeGreaterThan(0);
  });

  it("stops audio when changing devices", async () => {
    const { source, panel, audio } = setup({
      inputs: [input("a", "A"), input("b", "B")],
    });

    await panel.initialize();
    await panel.selectInput("a");
    source.emit(noteOn(60));
    audio.allNotesOffCalls = 0;
    await panel.selectInput("b");

    expect(audio.allNotesOffCalls).toBeGreaterThan(0);
  });

  it("can reconnect the same input after disconnecting", async () => {
    const { manager, source, workspace, panel } = setup({ inputs: [input("keyboard-1", "Keyboard")] });

    await panel.initialize();
    await panel.disconnect();
    await panel.selectInput("keyboard-1");
    source.emit(noteOn(60));

    expect(manager.disconnectInputCalls).toBe(1);
    expect(panel.getState().status).toBe("connected");
    expect(workspace.getSnapshot().intent.notesText).toBe("C4");
  });

  it("allows panel subscribers to unsubscribe", async () => {
    const { panel } = setup({ inputs: [] });
    let calls = 0;
    const unsubscribe = panel.subscribe(() => {
      calls += 1;
    });

    unsubscribe();
    await panel.initialize();

    expect(calls).toBe(0);
  });

  it("preserves the real select error in panel state", async () => {
    const { panel } = setup({ inputs: [input("a", "A")] });

    await panel.initialize();
    await panel.selectInput("missing");

    expect(panel.getState().status).toBe("error");
    expect(panel.getState().errorStep).toBe("select-input");
    expect(panel.getState().errorName).toBe("Error");
    expect(panel.getState().errorMessage).toBe("Dispositivo MIDI nao encontrado.");
  });

  it("updates input list when manager reports a state change", async () => {
    const { manager, panel } = setup({ inputs: [input("a", "A")] });

    await panel.initialize();
    manager.replaceInputs([input("a", "A"), input("b", "B")]);

    expect(panel.getState().inputs.map((candidate) => candidate.name)).toEqual(["A", "B"]);
  });
});

class FakeMidiManager {
  selectedInputId: string | null = null;
  disconnected = false;
  disconnectInputCalls = 0;
  private readonly inputChangeCallbacks = new Set<(inputs: readonly MidiInputInfo[]) => void>();

  constructor(
    private readonly supported: boolean,
    private inputs: readonly MidiInputInfo[],
    private readonly initializeError: Error | null,
  ) {}

  isSupported(): boolean {
    return this.supported;
  }

  async initialize(): Promise<void> {
    if (this.initializeError) {
      throw this.initializeError;
    }
  }

  getInputs(): MidiInputInfo[] {
    return [...this.inputs];
  }

  async selectInput(inputId: string): Promise<void> {
    if (!this.inputs.some((candidate) => candidate.id === inputId)) {
      throw new Error("Dispositivo MIDI nao encontrado.");
    }

    this.selectedInputId = inputId;
  }

  async disconnectInput(): Promise<void> {
    this.selectedInputId = null;
    this.disconnected = true;
    this.disconnectInputCalls += 1;
  }

  onInputChange(callback: (inputs: readonly MidiInputInfo[]) => void): () => void {
    this.inputChangeCallbacks.add(callback);

    return () => {
      this.inputChangeCallbacks.delete(callback);
    };
  }

  replaceInputs(inputs: readonly MidiInputInfo[]): void {
    this.inputs = inputs;
    this.inputChangeCallbacks.forEach((callback) => callback(this.getInputs()));
  }
}

class FakeMidiSource {
  private readonly callbacks = new Set<MidiNoteEventCallback>();

  onNoteEvent(callback: MidiNoteEventCallback): () => void {
    this.callbacks.add(callback);

    return () => {
      this.callbacks.delete(callback);
    };
  }

  emit(event: MidiNoteEvent): void {
    this.callbacks.forEach((callback) => callback(event));
  }

  listenerCount(): number {
    return this.callbacks.size;
  }
}

class FakeAudioController {
  allNotesOffCalls = 0;

  allNotesOff(): void {
    this.allNotesOffCalls += 1;
  }
}

function setup(options: {
  readonly supported?: boolean;
  readonly inputs?: readonly MidiInputInfo[];
  readonly initializeError?: Error;
} = {}): {
  readonly manager: FakeMidiManager;
  readonly source: FakeMidiSource;
  readonly workspace: MusicWorkspace;
  readonly panel: MidiPanelController;
  readonly audio: FakeAudioController;
} {
  const manager = new FakeMidiManager(options.supported ?? true, options.inputs ?? [], options.initializeError ?? null);
  const source = new FakeMidiSource();
  const workspace = new MusicWorkspace(DEFAULT_INPUTS);
  const midiWorkspace = new MidiWorkspaceController(source, workspace);
  const audio = new FakeAudioController();
  const panel = new MidiPanelController(manager, midiWorkspace, audio);

  return { manager, source, workspace, panel, audio };
}

function input(id: string, name: string): MidiInputInfo {
  return { id, name };
}

function noteOn(noteNumber: number, velocity = 96): MidiNoteEvent {
  return {
    type: "note-on",
    noteNumber,
    velocity,
    channel: 1,
    timestamp: noteNumber,
  };
}
