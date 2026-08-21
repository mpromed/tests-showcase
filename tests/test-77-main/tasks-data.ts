import rawData from "./tasks.json";

export type TaskWord = {
  word: string;
  audio: string;
};

export type ExtraWord = {
  word: string;
};

export type Task = {
  id: number;
  words: TaskWord[];
  extraWords: ExtraWord[];
};

export type ChoiceItem = {
  word: string;
  audio?: string;
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getAudioSrc(audio: string) {
  return `/tests/test-77-main/media/audio/${audio}`;
}

export function buildChoicePool(task: Task, level: 1 | 2): ChoiceItem[] {
  const targets: ChoiceItem[] = task.words.map((w) => ({
    word: w.word,
    audio: w.audio,
  }));
  if (level === 1) return targets;
  return [...targets, ...task.extraWords.map((w) => ({ word: w.word }))];
}
