import { describe, expect, it } from "vitest";
import { MidiNoteState } from "./MidiNoteState";
import { MidiNoteEvent } from "./MidiTypes";

describe("MidiNoteState", () => {
  it("adds a note on Note On", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(60, 90, 1, 10));

    expect(state.getActiveNotes()).toEqual([
      {
        noteNumber: 60,
        velocity: 90,
        channel: 1,
        startedAt: 10,
      },
    ]);
  });

  it("removes a note on Note Off", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(60, 90, 1, 10));
    state.noteOff(noteOff(60, 1, 20));

    expect(state.getActiveNotes()).toEqual([]);
  });

  it("prevents duplicates on the same channel and updates velocity", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(60, 70, 1, 10));
    state.noteOn(noteOn(60, 100, 1, 30));

    expect(state.getActiveNotes()).toEqual([
      {
        noteNumber: 60,
        velocity: 100,
        channel: 1,
        startedAt: 30,
      },
    ]);
  });

  it("keeps the same note on different channels independently", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(60, 70, 1, 10));
    state.noteOn(noteOn(60, 80, 2, 20));
    state.noteOff(noteOff(60, 1, 30));

    expect(state.getActiveNotes()).toEqual([
      {
        noteNumber: 60,
        velocity: 80,
        channel: 2,
        startedAt: 20,
      },
    ]);
  });

  it("orders active notes from low to high", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(67, 90, 1, 10));
    state.noteOn(noteOn(60, 90, 1, 20));
    state.noteOn(noteOn(64, 90, 1, 30));

    expect(state.getActiveNoteNumbers()).toEqual([60, 64, 67]);
  });

  it("clears all notes", () => {
    const state = new MidiNoteState();

    state.noteOn(noteOn(60, 90, 1, 10));
    state.noteOn(noteOn(64, 90, 1, 20));
    state.clear();

    expect(state.getActiveNotes()).toEqual([]);
  });
});

function noteOn(noteNumber: number, velocity: number, channel: number, timestamp: number): MidiNoteEvent {
  return {
    type: "note-on",
    noteNumber,
    velocity,
    channel,
    timestamp,
  };
}

function noteOff(noteNumber: number, channel: number, timestamp: number): MidiNoteEvent {
  return {
    type: "note-off",
    noteNumber,
    velocity: 0,
    channel,
    timestamp,
  };
}
