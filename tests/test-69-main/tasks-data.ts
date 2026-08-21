import rawData from "./tasks.json";

export type PhraseItem = {
  phrase: string;
  letters: string;
  correctWord: string;
};

export type Task = {
  id: number;
  phrases: PhraseItem[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;
