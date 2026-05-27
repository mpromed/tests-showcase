import raw from "./tasks.json";

export type SyllableWord = {
  id: number;
  wordBasis: string;
  correctWord: string;
};

export type SyllableTask = {
  id: number;
  wordPart: string;
  words: SyllableWord[];
};

type RawWord = { id: number; wordBasis: string; correctWord: string };
type RawTask = { id: number; wordPart: string; words: RawWord[] };

export const syllableTasks: SyllableTask[] = (raw as unknown as RawTask[]).map((task) => ({
  id: task.id,
  wordPart: task.wordPart,
  words: task.words.map((w) => ({
    id: w.id,
    wordBasis: w.wordBasis,
    correctWord: w.correctWord,
  })),
}));
