import rawData from "./tasks.json";

export type Phrase = {
  firstWord: string;
  secondWord: string;
};

export type Task = {
  id: number;
  phrases: Phrase[];
};

export const INSTRUCTION = "Подберите пары к словам";

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getBankWords(task: Task) {
  return task.phrases.map((phrase) => phrase.secondWord);
}

export function isBankWordVisible(secondWord: string, filled: (string | null)[]) {
  return !filled.includes(secondWord);
}

export function areAllBlanksFilled(filled: (string | null)[], correct: boolean[]) {
  return filled.every((value, index) => correct[index] || value !== null);
}

export function isCorrectPlacement(task: Task, index: number, word: string) {
  return word === task.phrases[index]?.secondWord;
}
