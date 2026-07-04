import { Note } from "../../music/Note";
import { Scale } from "../../music/Scale";
import {
  ScaleDirection,
  ScaleNoteAttempt,
  ScaleTrainingTarget,
} from "./ScaleTrainingTypes";

export interface ScaleTrainingTargetInput {
  readonly scale: Scale;
  readonly startOctave: number;
  readonly octaves: number;
  readonly direction: ScaleDirection;
}

export class ScaleTrainingEvaluator {
  createTarget(input: ScaleTrainingTargetInput): ScaleTrainingTarget {
    if (!Number.isInteger(input.startOctave)) {
      throw new Error("Start octave must be an integer.");
    }

    if (!Number.isInteger(input.octaves) || input.octaves < 1) {
      throw new Error("Octaves must be a positive integer.");
    }

    const ascending = buildAscendingNotes(input.scale, input.startOctave, input.octaves);
    const expectedNotes =
      input.direction === "ascending"
        ? ascending
        : input.direction === "descending"
          ? [...ascending].reverse()
          : [...ascending, ...ascending.slice(0, -1).reverse()];

    return {
      scale: input.scale,
      startOctave: input.startOctave,
      octaves: input.octaves,
      direction: input.direction,
      expectedNotes,
    };
  }

  evaluateNote(params: {
    readonly expectedNote: Note;
    readonly playedNote: Note;
    readonly timestamp: number;
    readonly previousCorrectTimestamp: number | null;
  }): ScaleNoteAttempt {
    return {
      expectedNote: params.expectedNote,
      playedNote: params.playedNote,
      correct: params.expectedNote.equals(params.playedNote),
      timestamp: params.timestamp,
      intervalFromPreviousMs:
        params.previousCorrectTimestamp === null ? null : params.timestamp - params.previousCorrectTimestamp,
    };
  }
}

function buildAscendingNotes(scale: Scale, startOctave: number, octaves: number): readonly Note[] {
  const notes: Note[] = [];

  for (let octaveOffset = 0; octaveOffset < octaves; octaveOffset += 1) {
    notes.push(...scale.notes.map((note) => withScaleOctave(scale.root, note, startOctave + octaveOffset)));
  }

  notes.push(withOctave(scale.root, startOctave + octaves));

  return notes;
}

function withScaleOctave(root: Note, note: Note, rootOctave: number): Note {
  const octaveOffset = note.pitchClass < root.pitchClass ? 1 : 0;

  return withOctave(note, rootOctave + octaveOffset);
}

function withOctave(note: Note, octave: number): Note {
  if (note.spelling) {
    return Note.fromSpelling(note.spelling, octave);
  }

  return Note.fromPitchClass(note.pitchClass, octave);
}
