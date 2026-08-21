import rawData from "./tasks.json";

export type WordItem = {
  baseWord: string;
  correctWord: string;
};

export type Task = {
  id: number;
  targetLetter: string;
  lettersList: string;
  wordsList: WordItem[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;
