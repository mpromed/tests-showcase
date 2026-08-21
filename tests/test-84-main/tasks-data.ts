import rawData from "./tasks.json";

export type Phrase = {
  firstWord: string;
  secondWords: string[];
};

export type Task = {
  id: number;
  phrases: Phrase[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export const INSTRUCTION = "Подберите слова к определению";

export type BankItem = {
  id: string;
  word: string;
};

export function normalizeWord(value: string) {
  return String(value ?? "").trim().toLowerCase();
}

export function buildBankItems(task: Task): BankItem[] {
  const items: BankItem[] = [];
  let index = 0;
  for (const phrase of task.phrases) {
    for (const word of phrase.secondWords) {
      items.push({ id: `${task.id}-${index}`, word });
      index += 1;
    }
  }
  return items;
}

export function getTotalSlotCount(task: Task) {
  return task.phrases.reduce((sum, phrase) => sum + phrase.secondWords.length, 0);
}

/** Проверка размещений в карточке: слова должны совпадать с secondWords, порядок не важен. */
export function validatePhrasePlacements(
  phrase: Phrase,
  placements: { slotIndex: number; word: string }[],
): Map<number, boolean> {
  const expectedCounts = new Map<string, number>();
  for (const w of phrase.secondWords) {
    const n = normalizeWord(w);
    expectedCounts.set(n, (expectedCounts.get(n) ?? 0) + 1);
  }

  const results = new Map<number, boolean>();
  const sorted = [...placements].sort((a, b) => a.slotIndex - b.slotIndex);

  for (const { slotIndex, word } of sorted) {
    const n = normalizeWord(word);
    const count = expectedCounts.get(n) ?? 0;
    if (count > 0) {
      results.set(slotIndex, true);
      expectedCounts.set(n, count - 1);
    } else {
      results.set(slotIndex, false);
    }
  }

  return results;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
