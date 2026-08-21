import rawData from "./tasks.json";

export type TaskWord = {
  word: string;
  image: string;
  audio: string;
};

export type ExtraWord = {
  word: string;
  image: string;
};

export type Task = {
  id: number;
  words: TaskWord[];
  extraWords: ExtraWord[];
};

export type ChoiceItem = {
  image: string;
  word: string;
  audio?: string;
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getImageSrc(image: string) {
  return `/tests/test-76-main/images/${image}`;
}

export function getAudioSrc(audio: string) {
  return `/tests/test-76-main/media/audio/${audio}`;
}

export function buildChoicePool(task: Task, level: 1 | 2): ChoiceItem[] {
  const targets: ChoiceItem[] = task.words.map((w) => ({
    image: w.image,
    word: w.word,
    audio: w.audio,
  }));
  if (level === 1) return targets;
  return [
    ...targets,
    ...task.extraWords.map((w) => ({ image: w.image, word: w.word })),
  ];
}
