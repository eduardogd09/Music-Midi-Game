import { describe, expect, it } from "vitest";
import { Note } from "../../music/Note";
import {
  ChordChangeTrainingSession,
  sequenceFromSymbols,
} from "./ChordChangeTrainingSession";

describe("ChordChangeTrainingSession", () => {
  it("starts a fixed sequence", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);

    expect(session.getState().status).toBe("waiting-first-chord");
    expect(session.getState().currentTarget?.label).toBe("C");
    expect(session.getState().nextTarget?.label).toBe("Am");
    expect(session.getState().currentIndex).toBe(0);
  });

  it("starts showing current and next targets", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);

    expect(session.getState().previousTarget).toBeNull();
    expect(session.getState().currentTarget?.label).toBe("C");
    expect(session.getState().nextTarget?.label).toBe("Am");
  });

  it("accepts the first chord without recording a transition", () => {
    const clock = createClock();
    const session = sessionWithClock(clock.now);

    session.start(sequence().targets);
    clock.advance(500);
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().status).toBe("running");
    expect(session.getState().previousTarget?.label).toBe("C");
    expect(session.getState().currentTarget?.label).toBe("Am");
    expect(session.getState().nextTarget?.label).toBe("F");
    expect(session.getState().transitions).toHaveLength(0);
  });

  it("updates previous, current and next targets when advancing", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().previousTarget?.label).toBe("C");
    expect(session.getState().currentTarget?.label).toBe("Am");
    expect(session.getState().nextTarget?.label).toBe("F");
  });

  it("records transition duration when the second chord is accepted", () => {
    const clock = createClock();
    const session = sessionWithClock(clock.now);

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4"));
    clock.advance(1120);
    session.submitNotes(notes("A3 C4 E4"));

    expect(session.getState().transitions).toHaveLength(1);
    expect(session.getState().transitions[0]).toMatchObject({
      durationMs: 1120,
      incorrectAttempts: 0,
    });
    expect(session.getState().transitions[0].from.label).toBe("C");
    expect(session.getState().transitions[0].to.label).toBe("Am");
  });

  it("shows the last chord as next target on the penultimate chord", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4"));
    session.submitNotes(notes("A3 C4 E4"));
    session.submitNotes(notes("F3 A3 C4"));

    expect(session.getState().previousTarget?.label).toBe("F");
    expect(session.getState().currentTarget?.label).toBe("G");
    expect(session.getState().nextTarget).toBeNull();
  });

  it("sets next target to null on the last chord and after completion", () => {
    const session = sessionWithClock();

    session.start(sequence(["C", "Am"]).targets);
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().currentTarget?.label).toBe("Am");
    expect(session.getState().nextTarget).toBeNull();

    session.submitNotes(notes("A3 C4 E4"));

    expect(session.getState().status).toBe("completed");
    expect(session.getState().currentTarget).toBeNull();
    expect(session.getState().nextTarget).toBeNull();
  });

  it("does not accept the next chord early as a correct answer", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("A3 C4 E4"));

    expect(session.getState().status).toBe("waiting-first-chord");
    expect(session.getState().currentTarget?.label).toBe("C");
    expect(session.getState().nextTarget?.label).toBe("Am");
    expect(session.getState().currentAttempt?.isCorrect).toBe(false);
  });

  it("accepts inversions and duplicated notes", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("E4 G4 C5 C6"));

    expect(session.getState().status).toBe("running");
    expect(session.getState().currentTarget?.label).toBe("Am");
    expect(session.getState().currentAttempt?.ignoredDuplicateCount).toBe(1);
  });

  it("rejects an extra note", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4 D5"));

    expect(session.getState().status).toBe("waiting-first-chord");
    expect(session.getState().currentAttempt?.isCorrect).toBe(false);
    expect(session.getState().totalIncorrectAttempts).toBe(1);
  });

  it("does not count empty input as an error", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes([]);

    expect(session.getState().status).toBe("waiting-first-chord");
    expect(session.getState().currentAttempt).toBeNull();
    expect(session.getState().totalIncorrectAttempts).toBe(0);
  });

  it("does not count incomplete movement as an incorrect attempt", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4"));

    expect(session.getState().currentAttempt?.isCorrect).toBe(false);
    expect(session.getState().totalIncorrectAttempts).toBe(0);
  });

  it("does not advance twice while the accepted chord is held", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4"));
    session.submitNotes(notes("C4 E4 G4"));

    expect(session.getState().currentTarget?.label).toBe("Am");
    expect(session.getState().currentIndex).toBe(1);
    expect(session.getState().totalIncorrectAttempts).toBe(0);
  });

  it("calculates average, fastest, slowest and accuracy on completion", () => {
    const clock = createClock();
    const session = sessionWithClock(clock.now);

    session.start(sequence(["C", "Am", "F"]).targets);
    session.submitNotes(notes("C4 E4 G4"));
    clock.advance(1200);
    session.submitNotes(notes("A3 C4 E4"));
    clock.advance(800);
    session.submitNotes(notes("F3 A3 C4"));

    const summary = session.getState().summary;

    expect(session.getState().status).toBe("completed");
    expect(summary?.totalTimeMs).toBe(2000);
    expect(summary?.averageTransitionMs).toBe(1000);
    expect(summary?.fastestTransition?.to.label).toBe("F");
    expect(summary?.slowestTransition?.to.label).toBe("Am");
    expect(summary?.accuracy).toBe(1);
  });

  it("includes incorrect attempts in transition and accuracy", () => {
    const clock = createClock();
    const session = sessionWithClock(clock.now);

    session.start(sequence(["C", "Am"]).targets);
    session.submitNotes(notes("C4 E4 G4"));
    clock.advance(300);
    session.submitNotes(notes("A3 C4 E4 D5"));
    clock.advance(300);
    session.submitNotes(notes("A3 C4 E4"));

    expect(session.getState().transitions[0].incorrectAttempts).toBe(1);
    expect(session.getState().summary?.totalIncorrectAttempts).toBe(1);
    expect(session.getState().summary?.accuracy).toBeCloseTo(2 / 3);
  });

  it("resets to idle", () => {
    const session = sessionWithClock();

    session.start(sequence().targets);
    session.submitNotes(notes("C4 E4 G4"));
    session.reset();

    expect(session.getState().status).toBe("idle");
    expect(session.getState().sequence).toHaveLength(0);
  });
});

function sessionWithClock(now: () => number = () => 0): ChordChangeTrainingSession {
  return new ChordChangeTrainingSession({ now });
}

function sequence(symbols: readonly string[] = ["C", "Am", "F", "G"]) {
  return sequenceFromSymbols(symbols.join("-").toLowerCase(), symbols);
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
