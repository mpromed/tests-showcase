import rawData from "./tasks.json";

export type Phrase = {
  phrase: string;
  image: string;
  audio: string;
};

export type Task = {
  id: number;
  phrases: [Phrase, Phrase];
};

export const INSTRUCTION = "Покажите";

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;
