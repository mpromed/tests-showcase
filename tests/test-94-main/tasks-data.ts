import rawData from "./tasks.json";

export type ColumnKey = "first" | "middle" | "last";

export type WordItem = {
  word: string;
  image: string;
};

export type Task = {
  id: number;
  letter: string;
  firstLetter: WordItem[];
  middleLetter: WordItem[];
  lastLetter: WordItem[];
};

export type PictureItem = {
  id: string;
  word: string;
  image: string;
  column: ColumnKey;
};

export type Difficulty = "easy" | "hard";

export const INSTRUCTION = "Разделите на группы";
export const FEEDBACK_MS = 800;
export const COLUMNS: ColumnKey[] = ["first", "middle", "last"];
export const SLOTS_PER_COLUMN = 4;

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getTaskPictures(task: Task): PictureItem[] {
  const groups: { column: ColumnKey; words: WordItem[] }[] = [
    { column: "first", words: task.firstLetter },
    { column: "middle", words: task.middleLetter },
    { column: "last", words: task.lastLetter },
  ];

  const items: PictureItem[] = [];
  for (const group of groups) {
    group.words.forEach((w, idx) => {
      items.push({
        id: `${task.id}-${group.column}-${idx}`,
        word: w.word,
        image: w.image,
        column: group.column,
      });
    });
  }
  return shuffle(items);
}

export function formatColumnTitle(letter: string, column: ColumnKey) {
  const L = String(letter ?? "").toUpperCase();
  if (column === "first") return `${L}__________`;
  if (column === "last") return `_________${L}`;
  return `_____${L}_____`;
}

export function splitLetters(word: string): string[] {
  return Array.from(String(word ?? ""));
}

export function shuffleLetters(word: string): string[] {
  const letters = splitLetters(word);
  if (letters.length < 2) return letters;

  const target = letters.join("");
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const next = shuffle(letters);
    if (next.join("") !== target) return next;
  }

  const fallback = [...letters];
  [fallback[0], fallback[1]] = [fallback[1], fallback[0]];
  return fallback;
}

export function lettersMatchWord(letters: string[], word: string) {
  return letters.join("") === word;
}
