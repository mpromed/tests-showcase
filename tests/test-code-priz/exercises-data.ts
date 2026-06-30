import type { Kod06Exercise } from "../shared/kod06CommonWord";
import { exercises as baseExercises } from "../test-kod-06-priznak/exercises-data";

const lc = (s: string) => s.toLowerCase();

/** Те же задания, что в test-kod-06-priznak, все слова в нижнем регистре. */
export const exercises: Kod06Exercise[] = baseExercises.map((ex) => ({
  ...ex,
  availableWords: ex.availableWords.map(lc),
  columns: ex.columns.map((col) => ({
    answer: lc(col.answer),
    words: col.words.map(lc),
  })),
}));
