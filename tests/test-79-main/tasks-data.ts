import rawData from "./tasks.json";

export type PhraseItem = {
  id: number;
  phrase: string;
  correctPhrase: string;
};

export type Task = {
  id: number;
  phrases: PhraseItem[];
  letters: string;
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function splitPhraseTemplate(template: string) {
  const idx = template.indexOf("_");
  if (idx < 0) return { before: template, after: "" };
  return {
    before: template.slice(0, idx),
    after: template.slice(idx + 1),
  };
}

export function getCorrectEnding(template: string, correctPhrase: string): string {
  const { before, after } = splitPhraseTemplate(template);
  if (!correctPhrase.startsWith(before)) return "";
  const rest = correctPhrase.slice(before.length);
  if (after) {
    const suffixIndex = rest.indexOf(after);
    if (suffixIndex >= 0) return rest.slice(0, suffixIndex).trim();
  }
  return rest.slice(0, 2);
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
