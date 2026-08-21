import rawData from "./tasks.json";

export type SyllableWord = {
  syllables: string[];
  word: string;
};

export type Task = {
  id: number;
  words: SyllableWord[];
};

export const INSTRUCTION = "Соберите слово из слогов";
export const VERIFY_OK_MS = 1000;

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export function joinSyllables(syllables: string[]) {
  return (syllables ?? []).join("");
}

export function normalizeWord(value: string) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function isCorrectAssembly(syllables: Array<string | null>, word: string) {
  if (syllables.some((s) => !s)) return false;
  return normalizeWord(joinSyllables(syllables as string[])) === normalizeWord(word);
}

export function emptyCells(count: number): Array<string | null> {
  return Array.from({ length: count }, () => null);
}
