import rawData from "./tasks.json";

export type Phrase = {
  fullPhrase: string;
  fistPart: string;
  secondPart: string;
};

export type Task = {
  id: number;
  phrases: Phrase[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export const INSTRUCTION = "Подберите подходящее наречие";

export function getBankWords(task: Task) {
  return task.phrases.map((phrase) => phrase.fistPart);
}

export function isBankWordVisible(fistPart: string, filled: (string | null)[]) {
  return !filled.includes(fistPart);
}

export function areAllBlanksFilled(filled: (string | null)[], correct: boolean[]) {
  return filled.every((value, index) => correct[index] || value !== null);
}
