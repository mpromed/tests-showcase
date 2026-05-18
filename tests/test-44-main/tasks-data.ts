import tasksRaw from "./tasks.json";

export type TaskDef = {
  id: number;
  words: string[];
  correctWord: string;
};

export const TASKS = tasksRaw as unknown as TaskDef[];
