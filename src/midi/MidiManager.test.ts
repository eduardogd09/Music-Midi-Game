import { describe, expect, it } from "vitest";
import { MidiManager } from "./MidiManager";
import { MidiInputLike, MidiMessageEventLike } from "./MidiTypes";

describe("MidiManager", () => {
  it("lists five simultaneous inputs without selecting automatically", async () => {
    const inputs = [
      fakeInput("umc", "UMC204HD 192k MIDI In"),
      fakeInput("thru", "Minilab3 DIN THRU"),
      fakeInput("hui", "Minilab3 MCU/HUI"),
      fakeInput("alv", "Minilab3 ALV"),
      fakeInput("midi", "Minilab3 MIDI"),
    ];
    const manager = new MidiManager(fakeNavigator(inputs));

    await manager.initialize();

    expect(manager.getInputs().map((input) => input.name)).toEqual([
      "UMC204HD 192k MIDI In",
      "Minilab3 DIN THRU",
      "Minilab3 MCU/HUI",
      "Minilab3 ALV",
      "Minilab3 MIDI",
    ]);
    expect(inputs.every((input) => input.openCount === 0)).toBe(true);
  });

  it("explicitly opens the fifth input and installs listener after opening", async () => {
    const inputs = [
      fakeInput("1", "One"),
      fakeInput("2", "Two"),
      fakeInput("3", "Three"),
      fakeInput("4", "Four"),
      fakeInput("5", "Minilab3 MIDI"),
    ];
    const manager = new MidiManager(fakeNavigator(inputs));

    await manager.initialize();
    await manager.selectInput("5");

    expect(inputs[4].openCount).toBe(1);
    expect(inputs[4].events).toEqual(["open", "add:midimessage"]);
  });

  it("converts status 144 to note-on and status 128 to note-off", async () => {
    const input = fakeInput("midi", "Minilab3 MIDI");
    const manager = new MidiManager(fakeNavigator([input]));
    const events: string[] = [];

    manager.onNoteEvent((event) => {
      events.push(`${event.type}:${event.noteNumber}:${event.velocity}:${event.channel}`);
    });

    await manager.initialize();
    await manager.selectInput("midi");
    input.emit([144, 55, 98]);
    input.emit([128, 55, 0]);

    expect(events).toEqual(["note-on:55:98:1", "note-off:55:0:1"]);
  });

  it("removes previous listener when switching inputs", async () => {
    const first = fakeInput("first", "First");
    const second = fakeInput("second", "Second");
    const manager = new MidiManager(fakeNavigator([first, second]));
    const events: number[] = [];

    manager.onNoteEvent((event) => events.push(event.noteNumber));

    await manager.initialize();
    await manager.selectInput("first");
    await manager.selectInput("second");
    first.emit([144, 60, 90]);
    second.emit([144, 64, 91]);

    expect(first.removeCount).toBe(1);
    expect(first.closeCount).toBe(1);
    expect(events).toEqual([64]);
  });

  it("disconnects only the input and keeps note subscribers for reconnection", async () => {
    const input = fakeInput("midi", "Minilab3 MIDI");
    const manager = new MidiManager(fakeNavigator([input]));
    const events: number[] = [];

    manager.onNoteEvent((event) => events.push(event.noteNumber));

    await manager.initialize();
    await manager.selectInput("midi");
    await manager.disconnectInput();
    input.emit([144, 60, 90]);
    await manager.selectInput("midi");
    input.emit([144, 64, 91]);

    expect(input.closeCount).toBe(1);
    expect(events).toEqual([64]);
  });

  it("dispose clears subscribers and access", async () => {
    const input = fakeInput("midi", "Minilab3 MIDI");
    const manager = new MidiManager(fakeNavigator([input]));
    const events: number[] = [];

    manager.onNoteEvent((event) => events.push(event.noteNumber));

    await manager.initialize();
    await manager.selectInput("midi");
    await manager.dispose();
    input.emit([144, 60, 90]);

    expect(events).toEqual([]);
    expect(manager.getInputs()).toEqual([]);
  });

  it("emits input changes on statechange", async () => {
    const access = fakeAccess([fakeInput("midi", "Minilab3 MIDI")]);
    const manager = new MidiManager({ requestMIDIAccess: async () => access });
    const names: string[][] = [];

    manager.onInputChange((inputs) => names.push(inputs.map((input) => input.name)));
    await manager.initialize();
    access.replaceInputs([fakeInput("midi", "Minilab3 MIDI"), fakeInput("other", "Other")]);

    expect(names).toEqual([["Minilab3 MIDI", "Other"]]);
  });
});

interface FakeInput extends MidiInputLike {
  readonly events: string[];
  readonly openCount: number;
  readonly closeCount: number;
  readonly removeCount: number;
  emit(data: readonly number[]): void;
}

function fakeInput(id: string, name: string): FakeInput {
  let handler: ((event: MidiMessageEventLike) => void) | null = null;
  const events: string[] = [];
  let openCount = 0;
  let closeCount = 0;
  let removeCount = 0;

  return {
    id,
    name,
    manufacturer: "Test",
    state: "connected",
    connection: "closed",
    get events() {
      return events;
    },
    get openCount() {
      return openCount;
    },
    get closeCount() {
      return closeCount;
    },
    get removeCount() {
      return removeCount;
    },
    async open() {
      openCount += 1;
      events.push("open");
    },
    async close() {
      closeCount += 1;
      events.push("close");
    },
    addEventListener(type, listener) {
      events.push(`add:${type}`);
      handler = listener;
    },
    removeEventListener(type, listener) {
      events.push(`remove:${type}`);
      if (handler === listener) {
        handler = null;
      }
      removeCount += 1;
    },
    emit(data: readonly number[]) {
      handler?.({ data, timeStamp: 10 });
    },
  };
}

interface FakeAccess {
  readonly inputs: Map<string, FakeInput>;
  replaceInputs(inputs: readonly FakeInput[]): void;
}

function fakeAccess(inputs: readonly FakeInput[]): FakeAccess {
  const listeners = new Set<(event: { readonly port: FakeInput }) => void>();
  const access = {
    inputs: new Map(inputs.map((input) => [input.id, input])),
    addEventListener(type: "statechange", listener: (event: { readonly port: FakeInput }) => void) {
      if (type === "statechange") {
        listeners.add(listener);
      }
    },
    removeEventListener(type: "statechange", listener: (event: { readonly port: FakeInput }) => void) {
      if (type === "statechange") {
        listeners.delete(listener);
      }
    },
    replaceInputs(nextInputs: readonly FakeInput[]) {
      access.inputs.clear();
      nextInputs.forEach((input) => access.inputs.set(input.id, input));
      listeners.forEach((listener) => listener({ port: nextInputs[0] }));
    },
  };

  return access;
}

function fakeNavigator(inputs: readonly FakeInput[]): { requestMIDIAccess: () => Promise<FakeAccess> } {
  return {
    requestMIDIAccess: async () => fakeAccess(inputs),
  };
}
