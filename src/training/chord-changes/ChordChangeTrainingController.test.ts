import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_INPUTS } from "../../playground/State";
import { MusicWorkspace } from "../../workspace/MusicWorkspace";
import { ChordChangeTrainingController } from "./ChordChangeTrainingController";
import { ChordChangeTrainingSession, sequenceFromSymbols } from "./ChordChangeTrainingSession";

describe("ChordChangeTrainingController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("evaluates Workspace notes after a delay", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(149);
    expect(controller.getState().status).toBe("waiting-first-chord");

    vi.advanceTimersByTime(1);
    expect(controller.getState().status).toBe("running");
    expect(controller.getState().currentTarget?.label).toBe("Am");
  });

  it("cancels premature evaluations while notes are changing", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4");
    vi.advanceTimersByTime(100);
    workspace.setNotes("C4 E4");
    vi.advanceTimersByTime(100);
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(149);

    expect(controller.getState().status).toBe("waiting-first-chord");

    vi.advanceTimersByTime(1);
    expect(controller.getState().status).toBe("running");
  });

  it("empty input does not count as an error", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("");
    vi.advanceTimersByTime(150);

    expect(controller.getState().status).toBe("waiting-first-chord");
    expect(controller.getState().totalIncorrectAttempts).toBe(0);
  });

  it("records a transition through Workspace notes", () => {
    vi.useFakeTimers();
    let time = 0;
    const { workspace, controller } = setup(() => time);

    controller.startTraining();
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(150);
    time += 940;
    workspace.setNotes("A3 C4 E4");
    vi.advanceTimersByTime(150);

    expect(controller.getState().transitions[0].durationMs).toBe(940);
  });

  it("disconnect removes Workspace subscription and pending timers", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4 E4 G4");
    controller.disconnect();
    vi.advanceTimersByTime(150);

    expect(controller.getState().status).toBe("waiting-first-chord");
  });
});

function setup(now: () => number = () => 0): {
  readonly workspace: MusicWorkspace;
  readonly controller: ChordChangeTrainingController;
} {
  const workspace = new MusicWorkspace(DEFAULT_INPUTS);
  const session = new ChordChangeTrainingSession({ now });
  const controller = new ChordChangeTrainingController(
    workspace,
    session,
    { evaluationDelayMs: 150 },
    [sequenceFromSymbols("test", ["C", "Am", "F"])],
  );

  controller.connect();

  return { workspace, controller };
}
