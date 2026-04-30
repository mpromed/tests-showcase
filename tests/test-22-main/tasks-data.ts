export type PhraseItem = {
  id: string;
  /** Текст до пропуска */
  before: string;
  /** Правильный предлог */
  correctPreposition: string;
  /** Текст после пропуска */
  after: string;
};

export type Task = {
  id: number;
  phrases: PhraseItem[];
};

export type Level = {
  id: number;
  level: number;
  tasks: Task[];
};

import rawLevels from "./tasks.json";

type RawPhrase = { id: number; phrase: string; preposition: string };
type RawTask = { id: number; phrases: RawPhrase[] };
type RawLevel = { id: number; level: number; tasks: RawTask[] };

const RAW_LEVELS = rawLevels as unknown as RawLevel[];

function splitPhraseWithBlank(raw: string): { before: string; after: string } {
  const parts = raw.split("_");
  const before = (parts[0] ?? "").trimEnd();
  const after = parts.slice(1).join("_").trimStart();
  return { before, after };
}

export const levels: Level[] = RAW_LEVELS.map((lvl) => ({
  id: lvl.id,
  level: lvl.level,
  tasks: lvl.tasks.map((t) => ({
    id: t.id,
    phrases: t.phrases.map((p) => {
      const { before, after } = splitPhraseWithBlank(p.phrase);
      return {
        id: `${lvl.level}-${t.id}-${p.id}`,
        before,
        after,
        correctPreposition: p.preposition,
      };
    }),
  })),
}));

