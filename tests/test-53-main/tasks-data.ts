import rawData from "./tasks.json";

export type TaskRow = {
  id: number;
  letters: string;
  words: string[];
};

export type Task = {
  id: number;
  lettersList: TaskRow[];
};

export const tasks = rawData as Task[];
