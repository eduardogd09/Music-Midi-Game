export interface MidiNoteEvent {
  readonly type: "note-on" | "note-off";
  readonly noteNumber: number;
  readonly velocity: number;
  readonly channel: number;
  readonly timestamp: number;
}

export interface MidiInputInfo {
  readonly id: string;
  readonly name: string;
  readonly manufacturer?: string;
  readonly state?: string;
  readonly connection?: string;
}

export interface ActiveMidiNote {
  readonly noteNumber: number;
  readonly velocity: number;
  readonly channel: number;
  readonly startedAt: number;
}

export interface MidiMessageEventLike {
  readonly data: ArrayLike<number>;
  readonly timeStamp?: number;
}

export interface MidiInputLike {
  readonly id: string;
  readonly name?: string;
  readonly manufacturer?: string;
  readonly state?: string;
  readonly connection?: string;
  open(): Promise<unknown>;
  close(): Promise<unknown>;
  addEventListener(type: "midimessage", listener: (event: MidiMessageEventLike) => void): void;
  removeEventListener(type: "midimessage", listener: (event: MidiMessageEventLike) => void): void;
}

export interface MidiStateChangeEventLike {
  readonly port: MidiInputLike;
}

export interface MidiAccessLike {
  readonly inputs: {
    get(id: string): MidiInputLike | undefined;
    values(): IterableIterator<MidiInputLike>;
  };
  addEventListener?(type: "statechange", listener: (event: MidiStateChangeEventLike) => void): void;
  removeEventListener?(type: "statechange", listener: (event: MidiStateChangeEventLike) => void): void;
}

export interface MidiNavigatorLike {
  requestMIDIAccess?: () => Promise<MidiAccessLike>;
}
