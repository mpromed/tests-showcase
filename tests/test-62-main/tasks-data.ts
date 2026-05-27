import raw from "./tasks.json";

export interface WordPair {
  original: string;
  correct: string | string[];
  multiAnagram?: boolean;
}

type RawWord = { original: string; correct: string };
type RawTask = { id: number; words: RawWord[] };

const RAW = raw as unknown as RawTask[];

export const TASKS: Record<number, WordPair[]> = Object.fromEntries(
  RAW.map((task) => [
    task.id,
    task.words.map((w) => ({
      original: w.original,
      correct: w.correct,
    })),
  ]),
);
