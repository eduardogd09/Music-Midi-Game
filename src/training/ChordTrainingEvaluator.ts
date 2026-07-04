import { Chord } from "../music/Chord";
import { Note } from "../music/Note";
import { ChordTrainingAttempt } from "./ChordTrainingTypes";

export class ChordTrainingEvaluator {
  evaluate(
    targetChord: Chord,
    playedNotes: readonly Note[],
    responseTimeMs: number | null = null,
  ): ChordTrainingAttempt {
    const targetPitchClasses = uniquePitchClasses(targetChord.notes);
    const playedPitchClasses = uniquePitchClasses(playedNotes);
    const missingPitchClasses = targetPitchClasses.filter((pitchClass) => !playedPitchClasses.includes(pitchClass));
    const extraPitchClasses = playedPitchClasses.filter((pitchClass) => !targetPitchClasses.includes(pitchClass));
    const detectedChord = Chord.detect(playedNotes);

    return {
      playedNotes: [...playedNotes],
      detectedChord,
      isCorrect: playedPitchClasses.length > 0 && missingPitchClasses.length === 0 && extraPitchClasses.length === 0,
      missingPitchClasses,
      extraPitchClasses,
      responseTimeMs,
      inversion: detectedChord?.inversion ?? null,
      ignoredDuplicateCount: playedNotes.length - playedPitchClasses.length,
    };
  }
}

function uniquePitchClasses(notes: readonly Note[]): readonly number[] {
  return [...new Set(notes.map((note) => note.pitchClass))].sort((left, right) => left - right);
}
