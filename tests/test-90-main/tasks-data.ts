import rawData from "./tasks.json";

export type Task = {
  id: number;
  phrase: string;
  subjects: string[];
  verb: string[];
  object: string[];
  image: string;
};

export type Level = {
  id: number;
  name: string;
  questions: [string, string, string];
  tasks: Task[];
};

export const INSTRUCTION = "Составьте фразу";

export const levels: Level[] = (rawData as { levels: Level[] }).levels;

export const FLASH_MS = 10_000;
export const SUCCESS_MS = 1_500;

export type SlotIndex = 0 | 1 | 2;

export function normalizePhrase(value: string) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function buildPhrase(slots: [string | null, string | null, string | null]) {
  return slots.filter(Boolean).join(" ");
}

export function getCorrectWords(task: Task): [string, string, string] {
  const expected = normalizePhrase(task.phrase);

  for (const subject of task.subjects) {
    for (const verb of task.verb) {
      for (const object of task.object) {
        const candidate = normalizePhrase(`${subject} ${verb} ${object}`);
        if (candidate === expected) {
          return [subject, verb, object];
        }
      }
    }
  }

  const parts = task.phrase.trim().split(/\s+/);
  return [parts[0] ?? "", parts[1] ?? "", parts.slice(2).join(" ")];
}

export function evaluateSlots(
  task: Task,
  slots: [string | null, string | null, string | null],
): { results: [boolean, boolean, boolean]; allCorrect: boolean } {
  const [correctSubject, correctVerb, correctObject] = getCorrectWords(task);
  const expected: [string, string, string] = [correctSubject, correctVerb, correctObject];
  const results: [boolean, boolean, boolean] = [false, false, false];

  for (let i = 0; i < 3; i += 1) {
    const slot = slots[i];
    results[i] = Boolean(slot && normalizePhrase(slot) === normalizePhrase(expected[i]));
  }

  return {
    results,
    allCorrect: results.every(Boolean),
  };
}

export function getColumnWords(task: Task, column: SlotIndex): string[] {
  if (column === 0) return task.subjects;
  if (column === 1) return task.verb;
  return task.object;
}
