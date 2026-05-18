import tasksRaw from "./tasks.json";

export type PhraseDef = {
  id: number;
  phrase: string;
  correctPreposition: string;
  image: string;
};

export type TaskDef = {
  id: number;
  prepositions: string[];
  phrases: PhraseDef[];
};

export const TASKS = tasksRaw as unknown as TaskDef[];

export const CARDS_BY_LEVEL: Record<1 | 2 | 3, number> = {
  1: 2,
  2: 4,
  3: 6,
};
