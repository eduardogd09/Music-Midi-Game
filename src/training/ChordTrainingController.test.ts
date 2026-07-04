import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_INPUTS } from "../playground/State";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { ChordTrainingController } from "./ChordTrainingController";
import { ChordTrainingSession } from "./ChordTrainingSession";
import { targetFromSymbol } from "./ChordTrainingSession";

describe("ChordTrainingController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("evaluates Workspace notes after a delay", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(149);
    expect(controller.getState().status).toBe("waiting");

    vi.advanceTimersByTime(1);
    expect(controller.getState().status).toBe("correct");
  });

  it("cancels premature evaluations while notes are still changing", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4");
    vi.advanceTimersByTime(100);
    workspace.setNotes("C4 E4");
    vi.advanceTimersByTime(100);
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(149);

    expect(controller.getState().status).toBe("waiting");

    vi.advanceTimersByTime(1);
    expect(controller.getState().status).toBe("correct");
  });

  it("empty input does not count as an error", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("");
    vi.advanceTimersByTime(150);

    expect(controller.getState().status).toBe("waiting");
    expect(controller.getState().lastAttempt).toBeNull();
  });

  it("keeps correct result after releasing notes", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(150);
    workspace.setNotes("");
    vi.advanceTimersByTime(150);

    expect(controller.getState().status).toBe("correct");
    expect(controller.getState().score).toBe(1);
  });

  it("disconnect removes Workspace subscription", () => {
    vi.useFakeTimers();
    const { workspace, controller } = setup();

    controller.startTraining();
    controller.disconnect();
    workspace.setNotes("C4 E4 G4");
    vi.advanceTimersByTime(150);

    expect(controller.getState().status).toBe("waiting");
  });
});

function setup(): { readonly workspace: MusicWorkspace; readonly controller: ChordTrainingController } {
  const workspace = new MusicWorkspace(DEFAULT_INPUTS);
  const session = new ChordTrainingSession({
    targets: [targetFromSymbol("C")],
    now: () => 0,
  });
  const controller = new ChordTrainingController(workspace, session, { evaluationDelayMs: 150 });

  controller.connect();

  return { workspace, controller };
}
