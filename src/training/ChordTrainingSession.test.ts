import { describe, expect, it } from "vitest";
import { Chord } from "../music/Chord";
import { Note } from "../music/Note";
import { ChordTrainingSession } from "./ChordTrainingSession";
import { targetFromSymbol } from "./ChordTrainingSession";

describe("ChordTrainingSession", () => {
  it("starts a session with the first target", () => {
    const session = sessionWithClock();

    session.start();

    expect(session.getState().status).toBe("waiting");
    expect(session.getState().target?.label).toBe("C");
  });

  it("sets an explicit target", () => {
    const session = sessionWithClock();

    session.setTarget(Chord.fromSymbol("G7"));

    expect(session.getState().target?.label).toBe("G7");
    expect(session.getState().status).toBe("waiting");
  });

  it("scores a correct answer and increments streak", () => {
    const clock = createClock();
    const session = sessionWithClock(clock.now);

    session.start();
    clock.advance(1840);
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().status).toBe("correct");
    expect(session.getState().score).toBe(1);
    expect(session.getState().streak).toBe(1);
    expect(session.getState().completedExercises).toBe(1);
    expect(session.getState().lastAttempt?.responseTimeMs).toBe(1840);
  });

  it("does not score the same target twice after it is correct", () => {
    const session = sessionWithClock();

    session.start();
    session.submitNotes(notes("C4 E4 G4"));
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().score).toBe(1);
  });

  it("records an error and resets streak", () => {
    const session = sessionWithClock();

    session.start();
    session.submitNotes(notes("C4 D4 G4"));

    expect(session.getState().status).toBe("incorrect");
    expect(session.getState().score).toBe(0);
    expect(session.getState().streak).toBe(0);
  });

  it("moves to the next chord", () => {
    const session = sessionWithClock();

    session.start();
    session.next();

    expect(session.getState().target?.label).toBe("F");
    expect(session.getState().lastAttempt).toBeNull();
  });

  it("resets to idle", () => {
    const session = sessionWithClock();

    session.start();
    session.submitNotes(notes("C4 E4 G4"));
    session.reset();

    expect(session.getState()).toMatchObject({
      status: "idle",
      target: null,
      score: 0,
      streak: 0,
    });
  });

  it("clears incomplete empty input without counting an error", () => {
    const session = sessionWithClock();

    session.start();
    session.submitNotes([]);

    expect(session.getState().status).toBe("waiting");
    expect(session.getState().lastAttempt).toBeNull();
  });
});

function sessionWithClock(now: () => number = () => 0): ChordTrainingSession {
  return new ChordTrainingSession({
    targets: ["C", "F", "G7"].map(targetFromSymbol),
    now,
  });
}

function createClock(): { readonly now: () => number; readonly advance: (ms: number) => void } {
  let time = 0;

  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

function notes(value: string): readonly Note[] {
  return value.split(" ").map((note) => Note.parse(note));
}
