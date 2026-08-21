import rawData from "./tasks.json";

export type Task = {
  id: number;
  phrase: string;
  correctPhrase: string;
};

export const INSTRUCTION = "Выберите лишние слова прочитайте предложение";

export const MAX_ATTEMPTS = 2;

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function tokenizePhrase(text: string): string[] {
  return String(text ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** Индексы лишних слов: токены phrase, не входящие в подпоследовательность correctPhrase. */
export function computeExtraWordIndices(phrase: string, correctPhrase: string): Set<number> {
  const phraseWords = tokenizePhrase(phrase);
  const correctWords = tokenizePhrase(correctPhrase);
  const extra = new Set<number>();
  let correctIndex = 0;

  for (let i = 0; i < phraseWords.length; i += 1) {
    const word = phraseWords[i]!;
    if (correctIndex < correctWords.length && word === correctWords[correctIndex]) {
      correctIndex += 1;
    } else {
      extra.add(i);
    }
  }

  return extra;
}

export function getTaskWords(task: Task): string[] {
  return tokenizePhrase(task.phrase);
}
