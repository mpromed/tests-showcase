import rawData from "./tasks.json";

export type CorrectWord = {
  word: string;
  image: string;
};

export type Task = {
  id: number;
  correctWords: CorrectWord[];
  lettersList: string[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getImageSrc(image: string) {
  return `/tests/test-68-main/images/${image}`;
}
