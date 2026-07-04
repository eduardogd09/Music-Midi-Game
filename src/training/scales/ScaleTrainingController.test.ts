import { describe, expect, it, vi } from "vitest";
import { Note } from "../../music/Note";
import { ScaleTrainingController, ScaleNoteAttackListener } from "./ScaleTrainingController";
import { ScaleTrainingSession } from "./ScaleTrainingSession";

describe("ScaleTrainingController", () => {
  it("forwards Note On attacks to the session", () => {
    const { source, controller } = setup();

    controller.connect();
    controller.startTraining();
    source.emit("C4", 100);

    expect(controller.getState().currentIndex).toBe(1);
  });

  it("ignores Note Off because the source exposes only attacks", () => {
    const { source, controller } = setup();

    controller.connect();
    controller.startTraining();
    source.emitOff("C4", 100);

    expect(controller.getState().currentIndex).toBe(0);
  });

  it("events after disconnect do not alter the session", () => {
    const { source, controller } = setup();

    controller.connect();
    controller.startTraining();
    controller.disconnect();
    source.emit("C4", 100);

    expect(controller.getState().currentIndex).toBe(0);
  });

  it("manual input uses the same session flow", () => {
    const { controller } = setup();

    controller.startTraining();
    controller.submitManualNote("C4", 100);

    expect(controller.getState().currentIndex).toBe(1);
    expect(controller.getManualError()).toBeNull();
  });

  it("stores manual parse errors without throwing", () => {
    const { controller } = setup();

    controller.startTraining();
    controller.submitManualNote("not-a-note", 100);

    expect(controller.getState().currentIndex).toBe(0);
    expect(controller.getManualError()).toContain("Invalid note");
  });

  it("immediate duplicates are ignored by the session", () => {
    const { source, controller } = setup();

    controller.connect();
    controller.startTraining();
    source.emit("C4", 100);
    source.emit("C4", 110);

    expect(controller.getState().attempts).toHaveLength(1);
    expect(controller.getState().currentIndex).toBe(1);
  });

  it("starting scales can end other modes through the provided hook", () => {
    const onStartTraining = vi.fn();
    const { controller } = setup(onStartTraining);

    controller.startTraining();

    expect(onStartTraining).toHaveBeenCalledOnce();
  });
});

class FakeNoteAttackSource {
  private readonly listeners = new Set<ScaleNoteAttackListener>();

  onNoteAttack(listener: ScaleNoteAttackListener): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(noteName: string, timestamp: number): void {
    this.listeners.forEach((listener) => listener({ note: Note.parse(noteName), timestamp }));
  }

  emitOff(_noteName: string, _timestamp: number): void {
    // Note Off intentionally has no representation in the attack source.
  }
}

function setup(onStartTraining?: () => void): {
  readonly source: FakeNoteAttackSource;
  readonly controller: ScaleTrainingController;
} {
  const source = new FakeNoteAttackSource();
  const session = new ScaleTrainingSession({ duplicateNoteThresholdMs: 20 });
  const controller = new ScaleTrainingController(source, session, { onStartTraining });

  return { source, controller };
}
