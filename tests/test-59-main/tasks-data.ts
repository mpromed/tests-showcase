import raw from "./tasks.json";

export type MiddleWord = {
  id: number;
  wordBasis: string;
  correctWord: string;
};

export type MiddleSyllableTask = {
  id: number;
  wordParts: string[];
  wordBasis: string;
  words: MiddleWord[];
};

type RawTask = {
  id: number;
  wordParts: string[];
  correctWords: string[];
  wordBasis: string;
};

export const middleSyllableTasks: MiddleSyllableTask[] = (raw as unknown as RawTask[]).map(
  (task) => ({
    id: task.id,
    wordParts: [...task.wordParts],
    wordBasis: task.wordBasis,
    words: task.correctWords.map((correctWord, idx) => ({
      id: idx + 1,
      wordBasis: task.wordBasis,
      correctWord,
    })),
  }),
);
