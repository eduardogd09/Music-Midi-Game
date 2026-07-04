import { describe, expect, it } from "vitest";
import { Note } from "../../music/Note";
import { Scale } from "../../music/Scale";
import { createScaleTrainingTarget, ScaleTrainingSession } from "./ScaleTrainingSession";

describe("ScaleTrainingSession", () => {
  it("starts waiting for the first note", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));

    expect(session.getState().status).toBe("waiting");
    expect(session.getState().target?.expectedNotes[0].toString()).toBe("C4");
  });

  it("advances on a correct note with the correct octave", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("C4"), 100);

    expect(session.getState().status).toBe("running");
    expect(session.getState().currentIndex).toBe(1);
  });

  it("does not advance on the wrong octave", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("C5"), 100);

    expect(session.getState().currentIndex).toBe(0);
    expect(session.getState().attempts[0].correct).toBe(false);
  });

  it("does not advance on a wrong note and can continue afterward", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("C#4"), 100);
    session.submitNote(note("C4"), 200);

    expect(session.getState().currentIndex).toBe(1);
    expect(session.getState().attempts.map((attempt) => attempt.correct)).toEqual([false, true]);
  });

  it("does not advance when notes are played out of order", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("D4"), 100);

    expect(session.getState().currentIndex).toBe(0);
  });

  it("starts the timer on the first correct note", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("C#4"), 50);
    playCMajor(session, 100, 100);

    expect(session.getState().summary?.totalTimeMs).toBe(700);
  });

  it("calculates total time, average interval and completion", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    playCMajor(session, 100, 100);

    expect(session.getState().status).toBe("completed");
    expect(session.getState().summary).toMatchObject({
      totalTimeMs: 700,
      correctNotes: 8,
      incorrectNotes: 0,
      accuracy: 1,
      averageIntervalMs: 100,
      timingConsistency: 100,
    });
  });

  it("calculates lower timing consistency for irregular intervals", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"].forEach((value, index) => {
      session.submitNote(note(value), [0, 100, 300, 400, 800, 900, 1500, 1600][index]);
    });

    expect(session.getState().summary?.timingConsistency).toBeLessThan(100);
  });

  it("ignores immediate duplicate note-on noise", () => {
    const session = new ScaleTrainingSession({ duplicateNoteThresholdMs: 20 });

    session.start(target("C Major"));
    session.submitNote(note("C4"), 100);
    session.submitNote(note("C4"), 110);

    expect(session.getState().attempts).toHaveLength(1);
    expect(session.getState().currentIndex).toBe(1);
  });

  it("resets to idle", () => {
    const session = sessionWithClock();

    session.start(target("C Major"));
    session.submitNote(note("C4"), 100);
    session.reset();

    expect(session.getState().status).toBe("idle");
    expect(session.getState().target).toBeNull();
  });
});

function sessionWithClock(): ScaleTrainingSession {
  return new ScaleTrainingSession({ now: () => 0 });
}

function target(symbol: string) {
  return createScaleTrainingTarget({
    scale: Scale.fromSymbol(symbol),
    startOctave: 4,
    octaves: 1,
    direction: "ascending",
  });
}

function playCMajor(session: ScaleTrainingSession, start: number, interval: number): void {
  ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"].forEach((value, index) => {
    session.submitNote(note(value), start + index * interval);
  });
}

function note(value: string): Note {
  return Note.parse(value);
}
