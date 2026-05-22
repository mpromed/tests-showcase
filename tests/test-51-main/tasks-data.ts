import raw from "./tasks.json";

export type WordTask = {
  id: number;
  words: string[];
  sentences: { phrase: string; correctWord: string }[];
};

type RawPhrase = { id: number; phrase: string; correctWord: string };
type RawTask = { id: number; phrases: RawPhrase[] };

export const wordTasks: WordTask[] = (raw as unknown as RawTask[]).map((task) => ({
  id: task.id,
  words: task.phrases.map((p) => p.correctWord),
  sentences: task.phrases.map((p) => ({
    phrase: p.phrase,
    correctWord: p.correctWord,
  })),
}));

export function splitPhrase(phrase: string): [string, string] {
  const idx = phrase.indexOf("_");
  if (idx === -1) return [phrase, ""];
  return [phrase.slice(0, idx), phrase.slice(idx + 1)];
}
