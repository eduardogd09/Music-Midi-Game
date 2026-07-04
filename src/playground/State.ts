import { PlaygroundIntent, Result } from "../domain/playground/PlaygroundDomain";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { WorkspaceSnapshot } from "../workspace/WorkspaceSnapshot";

export type PlaygroundInputs = PlaygroundIntent;

export interface PlaygroundState {
  readonly snapshot: WorkspaceSnapshot;
  readonly inputs: PlaygroundInputs;
  readonly parsedNotes: WorkspaceSnapshot["currentNotes"];
  readonly duplicateNoteCount: number;
  readonly detectedChord: WorkspaceSnapshot["currentChord"];
  readonly noteError: string | null;
  readonly compatibleScales: WorkspaceSnapshot["lastAnalysis"]["playground"]["compatibleScales"];
  readonly compatibleKeys: WorkspaceSnapshot["lastAnalysis"]["playground"]["compatibleKeys"];
  readonly pitchClasses: readonly number[];
  readonly detectedIntervals: readonly string[];
  readonly builtChord: WorkspaceSnapshot["lastAnalysis"]["playground"]["builtChord"];
  readonly builtScale: WorkspaceSnapshot["lastAnalysis"]["playground"]["builtScale"];
  readonly builtKey: WorkspaceSnapshot["lastAnalysis"]["playground"]["builtKey"];
  readonly options: WorkspaceSnapshot["lastAnalysis"]["playground"]["options"];
}

export const DEFAULT_INPUTS: PlaygroundInputs = {
  notesText: "C E G B",
  educationLevel: "advanced",
  chordRootLetter: "C",
  chordAccidental: "natural",
  chordQuality: "major",
  chordExtension: "maj7",
  chordAlteration: "none",
  chordBassMode: "none",
  chordBassLetter: "C",
  chordBassAccidental: "natural",
  scaleRootLetter: "E",
  scaleAccidental: "flat",
  scaleType: "major",
  keyTonicLetter: "E",
  keyAccidental: "flat",
  keyMode: "major",
};

export function createPlaygroundState(workspace: MusicWorkspace): PlaygroundState {
  const snapshot = workspace.getSnapshot();
  const playground = snapshot.lastAnalysis.playground;

  return {
    snapshot,
    inputs: snapshot.intent,
    parsedNotes: snapshot.currentNotes,
    duplicateNoteCount: playground.duplicateNoteCount,
    detectedChord: snapshot.currentChord,
    noteError: playground.noteError,
    compatibleScales: playground.compatibleScales,
    compatibleKeys: playground.compatibleKeys,
    pitchClasses: playground.pitchClasses,
    detectedIntervals: playground.detectedIntervals,
    builtChord: playground.builtChord,
    builtScale: playground.builtScale,
    builtKey: playground.builtKey,
    options: playground.options,
  };
}

export function parseNotes(value: string): Result<readonly unknown[]> {
  const workspace = new MusicWorkspace({ ...DEFAULT_INPUTS, notesText: value });
  const playground = workspace.getSnapshot().lastAnalysis.playground;

  return playground.noteError ? { ok: false, error: playground.noteError } : { ok: true, value: playground.parsedNotes };
}
