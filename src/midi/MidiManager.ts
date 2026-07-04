import { MidiMessageParser } from "./MidiMessageParser";
import {
  MidiAccessLike,
  MidiInputInfo,
  MidiInputLike,
  MidiMessageEventLike,
  MidiNavigatorLike,
  MidiNoteEvent,
  MidiStateChangeEventLike,
} from "./MidiTypes";

export type MidiNoteEventCallback = (event: MidiNoteEvent) => void;
export type MidiInputChangeCallback = (inputs: readonly MidiInputInfo[]) => void;

export class MidiManager {
  private access: MidiAccessLike | null = null;
  private selectedInput: MidiInputLike | null = null;
  private selectedInputMessageHandler: ((message: MidiMessageEventLike) => void) | null = null;
  private readonly noteCallbacks = new Set<MidiNoteEventCallback>();
  private readonly inputChangeCallbacks = new Set<MidiInputChangeCallback>();
  private readonly stateChangeHandler = (event: MidiStateChangeEventLike) => {
    console.log("[MIDI] statechange", {
      id: event.port.id,
      name: event.port.name,
      state: event.port.state,
      connection: event.port.connection,
    });

    if (this.selectedInput?.id === event.port.id && event.port.state === "disconnected") {
      void this.disconnectInput();
    }

    this.emitInputChange();
  };

  constructor(
    private readonly midiNavigator: MidiNavigatorLike = navigator as MidiNavigatorLike,
    private readonly parser = new MidiMessageParser(),
  ) {}

  isSupported(): boolean {
    return typeof this.midiNavigator.requestMIDIAccess === "function";
  }

  async initialize(): Promise<void> {
    console.log("[MIDI] initialize:start");

    if (!this.midiNavigator.requestMIDIAccess) {
      throw new Error("Seu navegador nao oferece suporte a Web MIDI API.");
    }

    try {
      this.access = await this.midiNavigator.requestMIDIAccess();
      this.access.addEventListener?.("statechange", this.stateChangeHandler);
      console.log("[MIDI] initialize:access-granted");
      console.log("[MIDI] inputs", this.getInputs());
    } catch (error) {
      logMidiFailure("initialize", error);
      const message = error instanceof Error ? error.message : "Permissao MIDI negada.";
      throw new Error(message);
    }
  }

  getInputs(): MidiInputInfo[] {
    if (!this.access) {
      return [];
    }

    return [...this.access.inputs.values()].map((input) => ({
      id: input.id,
      name: input.name || "Dispositivo MIDI sem nome",
      manufacturer: input.manufacturer || undefined,
      state: input.state,
      connection: input.connection,
    }));
  }

  async selectInput(id: string): Promise<void> {
    console.log("[MIDI] reconnect select:start", id);
    console.log("[MIDI] select:start", id);

    if (!this.access) {
      throw new Error("MIDI ainda nao foi inicializado.");
    }

    const input = this.access.inputs.get(id);

    if (!input) {
      const error = new Error(`Entrada MIDI nao encontrada: ${id}`);
      logMidiFailure("select-input", error);
      throw error;
    }

    console.log("[MIDI] select:found", input);

    if (input.state === "disconnected") {
      const error = new Error(`Entrada MIDI desconectada: ${id}`);
      logMidiFailure("select-input", error);
      throw error;
    }

    await this.detachSelectedInput();
    console.log("[MIDI] antes de abrir", describeInput(input));
    await input.open();
    console.log("[MIDI] reconnect input:opened");
    console.log("[MIDI] depois de abrir", describeInput(input));

    const handler = (message: MidiMessageEventLike) => {
      console.log("[MIDI] message", {
        input: input.name,
        data: Array.from(message.data),
      });
      const event = this.parser.parse(message);

      if (event) {
        this.noteCallbacks.forEach((callback) => callback(event));
      }
    };

    input.addEventListener("midimessage", handler);
    console.log("[MIDI] listener:installed", input.name);
    this.selectedInput = input;
    this.selectedInputMessageHandler = handler;
  }

  onNoteEvent(callback: MidiNoteEventCallback): () => void {
    this.noteCallbacks.add(callback);

    return () => {
      this.noteCallbacks.delete(callback);
    };
  }

  onInputChange(callback: MidiInputChangeCallback): () => void {
    this.inputChangeCallbacks.add(callback);

    return () => {
      this.inputChangeCallbacks.delete(callback);
    };
  }

  async disconnectInput(): Promise<void> {
    console.log("[MIDI] disconnect input:start");
    await this.detachSelectedInput();
    console.log("[MIDI] disconnect input:closed");
  }

  async dispose(): Promise<void> {
    await this.disconnectInput();
    this.access?.removeEventListener?.("statechange", this.stateChangeHandler);
    this.noteCallbacks.clear();
    this.inputChangeCallbacks.clear();
    this.access = null;
  }

  private async detachSelectedInput(): Promise<void> {
    if (this.selectedInput && this.selectedInputMessageHandler) {
      this.selectedInput.removeEventListener("midimessage", this.selectedInputMessageHandler);
      await this.selectedInput.close();
    }

    this.selectedInput = null;
    this.selectedInputMessageHandler = null;
  }

  private emitInputChange(): void {
    const inputs = this.getInputs();

    this.inputChangeCallbacks.forEach((callback) => callback(inputs));
  }
}

function describeInput(input: MidiInputLike): Record<string, string | undefined> {
  return {
    id: input.id,
    name: input.name,
    state: input.state,
    connection: input.connection,
  };
}

export function logMidiFailure(step: string, error: unknown): void {
  console.error("[MIDI] failure", {
    step,
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });
}
