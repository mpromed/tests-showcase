import rawData from "./tasks.json";

export type WordInPass = {
  id: number;
  correctWord: string;
  incorrectWord: string;
};

export type Task = {
  id: number;
  audio: string;
  phrase: string;
  phraseWithPass: string;
  wordsInPass: WordInPass[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getAudioSrc(audioFile: string) {
  return `/tests/test-71-main/media/audio/${audioFile}`;
}
