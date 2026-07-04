import { Note } from "../../music/Note";
import { logMidiFailure, MidiManager } from "../../midi/MidiManager";
import { MidiWorkspaceController } from "../../midi/MidiWorkspaceController";
import { DEFAULT_MIDI_PANEL_STATE, MidiPanelState, MidiPanelStatus } from "./MidiPanelState";

type MidiPanelMidiManager = Pick<
  MidiManager,
  "disconnectInput" | "getInputs" | "initialize" | "isSupported" | "onInputChange" | "selectInput"
>;
type MidiPanelAudioController = {
  allNotesOff(): void;
};

export type MidiPanelListener = (state: MidiPanelState) => void;

export class MidiPanelController {
  private state: MidiPanelState;
  private readonly listeners = new Set<MidiPanelListener>();
  private unsubscribeWorkspace: (() => void) | null = null;
  private unsubscribeInputChange: (() => void) | null = null;

  constructor(
    private readonly midiManager: MidiPanelMidiManager,
    private readonly midiWorkspaceController: MidiWorkspaceController,
    private readonly audioController?: MidiPanelAudioController,
  ) {
    this.state = {
      ...DEFAULT_MIDI_PANEL_STATE,
      supported: this.midiManager.isSupported(),
      status: this.midiManager.isSupported() ? "idle" : "unsupported",
      errorMessage: this.midiManager.isSupported() ? null : unsupportedMessage(),
      errorStep: this.midiManager.isSupported() ? null : "constructor",
      errorName: null,
    };
    this.unsubscribeInputChange = this.midiManager.onInputChange((inputs) => this.handleInputsChanged(inputs));
  }

  async initialize(): Promise<void> {
    if (!this.midiManager.isSupported()) {
      this.setState({
        supported: false,
        status: "unsupported",
        errorMessage: unsupportedMessage(),
        errorStep: "initialize",
        errorName: null,
      });
      return;
    }

    this.setState({ status: "requesting-permission", errorMessage: null, errorStep: null, errorName: null });

    try {
      await this.midiManager.initialize();
      const inputs = this.midiManager.getInputs();

      if (inputs.length === 0) {
        this.setState({
          inputs,
          selectedInputId: null,
          status: "no-devices",
          errorMessage: "Nenhum dispositivo MIDI foi encontrado. Conecte um dispositivo e clique em Atualizar.",
        });
        return;
      }

      this.setState({ inputs, status: "ready", errorMessage: null, errorStep: null, errorName: null });

      if (inputs.length === 1) {
        await this.selectInput(inputs[0].id);
      }
    } catch (error) {
      logMidiFailure("initialize", error);
      this.setState({
        status: classifyError(errorMessage(error)),
        ...errorState("initialize", error),
      });
    }
  }

  async selectInput(inputId: string): Promise<void> {
    try {
      console.log("[MIDI] select:start", inputId);
      this.audioController?.allNotesOff();
      this.midiWorkspaceController.stop();
      this.midiWorkspaceController.clear();
      await this.midiManager.selectInput(inputId);
      this.midiWorkspaceController.start();
      console.log("[MIDI] workspace controller:restarted");
      console.log("[MIDI] workspace-controller:started");
      this.ensureWorkspaceSubscription();
      this.setState({
        selectedInputId: inputId,
        status: "connected",
        activeNotes: [],
        errorMessage: null,
        errorStep: null,
        errorName: null,
      });
    } catch (error) {
      logMidiFailure("select-input", error);
      this.setState({
        selectedInputId: null,
        status: "error",
        ...errorState("select-input", error),
      });
    }
  }

  refreshInputs(): void {
    this.handleInputsChanged(this.midiManager.getInputs());
  }

  private handleInputsChanged(inputs: readonly MidiPanelState["inputs"][number][]): void {
    const selectedInputStillExists =
      this.state.selectedInputId === null || inputs.some((input) => input.id === this.state.selectedInputId);

    if (!selectedInputStillExists) {
      this.audioController?.allNotesOff();
      this.midiWorkspaceController.stop();
      this.midiWorkspaceController.clear();
    }

    this.setState({
      inputs,
      selectedInputId: selectedInputStillExists ? this.state.selectedInputId : null,
      activeNotes: selectedInputStillExists ? this.state.activeNotes : [],
      status: inputs.length === 0 ? "no-devices" : selectedInputStillExists ? this.state.status : "ready",
      errorMessage:
        inputs.length === 0
          ? "Nenhum dispositivo MIDI foi encontrado. Conecte um dispositivo e clique em Atualizar."
          : selectedInputStillExists
            ? this.state.errorMessage
            : "O dispositivo MIDI foi desconectado.",
    });
  }

  clearNotes(): void {
    this.audioController?.allNotesOff();
    this.midiWorkspaceController.clear();
    this.syncActiveNotes();
  }

  async disconnect(): Promise<void> {
    this.audioController?.allNotesOff();
    this.midiWorkspaceController.stop();
    this.midiWorkspaceController.clear();
    this.unsubscribeWorkspace?.();
    this.unsubscribeWorkspace = null;
    await this.midiManager.disconnectInput();
    this.setState({
      status: this.midiManager.isSupported() && this.state.inputs.length > 0 ? "ready" : "idle",
      selectedInputId: null,
      activeNotes: [],
      errorMessage: null,
      errorStep: null,
      errorName: null,
    });
  }

  getState(): MidiPanelState {
    return this.state;
  }

  subscribe(listener: MidiPanelListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  destroy(): void {
    this.audioController?.allNotesOff();
    void this.disconnect();
    this.unsubscribeInputChange?.();
    this.unsubscribeInputChange = null;
  }

  private ensureWorkspaceSubscription(): void {
    if (this.unsubscribeWorkspace) {
      return;
    }

    this.unsubscribeWorkspace = this.midiWorkspaceController.subscribe(() => this.syncActiveNotes());
  }

  private syncActiveNotes(): void {
    this.setState({
      activeNotes: this.midiWorkspaceController.getActiveNotes().map((note) => ({
        ...note,
        name: Note.fromMidiNumber(note.noteNumber).toString(),
      })),
    });
  }

  private setState(patch: Partial<MidiPanelState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener(this.state));
  }
}

function classifyError(message: string): MidiPanelStatus {
  const normalized = message.toLowerCase();

  if (normalized.includes("suporte") || normalized.includes("support")) {
    return "unsupported";
  }

  if (normalized.includes("permiss") || normalized.includes("denied")) {
    return "permission-denied";
  }

  return "error";
}

function unsupportedMessage(): string {
  return "Este navegador nao oferece suporte a Web MIDI API. Use uma versao recente do Chrome ou Edge.";
}

function errorState(step: string, error: unknown): Pick<MidiPanelState, "errorMessage" | "errorName" | "errorStep"> {
  const message = errorMessage(error);

  return {
    errorStep: step,
    errorName: error instanceof Error ? error.name : null,
    errorMessage: message,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
