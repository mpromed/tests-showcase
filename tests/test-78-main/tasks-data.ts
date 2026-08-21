import rawData from "./tasks.json";

export type Task = {
  id: number;
  phrase: string;
  audio: string;
  extraWords: string[];
};

export type ChoiceItem = {
  word: string;
  tokenId: string;
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getAudioSrc(audio: string) {
  return `/tests/test-78-main/media/audio/${audio}`;
}

export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/^[«"'(\[]+|[»"')\].,!?;:…—–-]+$/g, "")
    .replace(/[.,!?;:…—–]/g, "");
}

export function phraseToWords(phrase: string): string[] {
  return phrase
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeWord);
}
function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildChoicePool(task: Task, level: 1 | 2): ChoiceItem[] {
  const phraseWords = phraseToWords(task.phrase);
  const targets: ChoiceItem[] = phraseWords.map((word, index) => ({
    word,
    tokenId: `p-${index}`,
  }));

  if (level === 1) return shuffle(targets);

  const extraPicks = shuffle([...task.extraWords]).slice(0, 2);
  const extras: ChoiceItem[] = extraPicks.map((word, index) => ({
    word: normalizeWord(word),
    tokenId: `e-${index}-${word}`,
  }));
  return shuffle([...targets, ...extras]);
}