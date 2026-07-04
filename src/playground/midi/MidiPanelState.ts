import { MidiInputInfo } from "../../midi/MidiTypes";

export type MidiPanelStatus =
  | "idle"
  | "requesting-permission"
  | "ready"
  | "connected"
  | "no-devices"
  | "permission-denied"
  | "unsupported"
  | "error";

export interface MidiPanelActiveNote {
  readonly name: string;
  readonly noteNumber: number;
  readonly velocity: number;
  readonly channel: number;
  readonly startedAt: number;
}

export interface MidiPanelState {
  readonly supported: boolean;
  readonly status: MidiPanelStatus;
  readonly inputs: readonly MidiInputInfo[];
  readonly selectedInputId: string | null;
  readonly activeNotes: readonly MidiPanelActiveNote[];
  readonly errorMessage: string | null;
  readonly errorStep: string | null;
  readonly errorName: string | null;
}

export const DEFAULT_MIDI_PANEL_STATE: MidiPanelState = {
  supported: true,
  status: "idle",
  inputs: [],
  selectedInputId: null,
  activeNotes: [],
  errorMessage: null,
  errorStep: null,
  errorName: null,
};
