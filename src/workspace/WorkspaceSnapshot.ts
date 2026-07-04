import { PlaygroundAnalysis, PlaygroundIntent } from "../domain/playground/PlaygroundDomain";
import { ChordAnalysis } from "../music/Analysis";
import { Chord } from "../music/Chord";
import { Key } from "../music/Key";
import { Note } from "../music/Note";
import { Scale } from "../music/Scale";

export type WorkspaceLanguage = "pt-BR" | "en-US";
export type WorkspaceTheme = "dark" | "light";
export type WorkspaceNotation = "latin" | "english";

export interface WorkspacePreferences {
  readonly language: WorkspaceLanguage;
  readonly showDoubleAccidentals: boolean;
  readonly educationalMode: boolean;
  readonly showEnharmonicEquivalents: boolean;
  readonly theme: WorkspaceTheme;
  readonly notation: WorkspaceNotation;
  readonly accidentalPreference: "sharps" | "flats";
}

export interface WorkspaceAnalysis {
  readonly tonal?: ChordAnalysis | null;
  readonly chordFunction?: string;
  readonly cadence?: string;
  readonly dominant?: string;
  readonly borrowed?: boolean;
  readonly resolution?: string;
  readonly modulation?: string;
  readonly quality?: string;
  readonly playground: PlaygroundAnalysis;
}

export interface WorkspaceExerciseContext {
  readonly currentExercise?: string;
  readonly currentLesson?: string;
  readonly difficulty?: string;
  readonly currentTargetChord?: Chord;
}

export interface WorkspaceSnapshot {
  readonly intent: PlaygroundIntent;
  readonly currentKey: Key | null;
  readonly currentScale: Scale | null;
  readonly currentChord: Chord | null;
  readonly currentNotes: readonly Note[];
  readonly lastAnalysis: WorkspaceAnalysis;
  readonly preferences: WorkspacePreferences;
  readonly exercise: WorkspaceExerciseContext;
  readonly historySize: number;
  readonly timestamp: number;
}

export function freezeSnapshot(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  return Object.freeze({
    ...snapshot,
    currentNotes: Object.freeze([...snapshot.currentNotes]),
    preferences: Object.freeze({ ...snapshot.preferences }),
    exercise: Object.freeze({ ...snapshot.exercise }),
    lastAnalysis: Object.freeze({ ...snapshot.lastAnalysis }),
  });
}
