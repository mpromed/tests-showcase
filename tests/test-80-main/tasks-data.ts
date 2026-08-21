import rawData from "./tasks.json";

export type Task = {
  id: number;
  question: string;
  audio: string;
  answers: string[];
  correctAnswer: string;
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getAudioSrc(audio: string) {
  return `/tests/test-80-main/media/audio/${audio}`;
}

export function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase();
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
