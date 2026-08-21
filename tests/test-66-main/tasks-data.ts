import raw from "./tasks.json";

export type TaskWord = {
  id: number;
  word: string;
  audio: string;
};

export type ListeningWordTask = {
  id: number;
  words: TaskWord[];
};

export const TASKS = raw as ListeningWordTask[];
