import raw from "./tasks.json";

export type WordDef = {
  id: number;
  word: string;
  correctLetters: string[];
};

export type CardDef = {
  id: number;
  words: WordDef[];
};

export type TaskDef = {
  id: number;
  letters: string[];
  cards: CardDef[];
};

type RawWord = { id: number; word: string; correctLetters: string[] };
type RawCard = { id: number; words: RawWord[] };
type RawTask = { id: number; letters: string[]; cards: RawCard[] };

export const TASKS: TaskDef[] = raw as unknown as RawTask[];

export function parseWordSegments(word: string): string[] {
  return word.split("_");
}

export function gapCountForWord(word: string): number {
  const n = parseWordSegments(word).length - 1;
  return Math.max(0, n);
}
