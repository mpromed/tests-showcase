import raw from "./tasks.json";

export type PhraseItem = {
  id: string;
  before: string;
  correctEnding: string;
  after: string;
};

export type Task = {
  id: number;
  phrases: PhraseItem[];
};

type RawPhrase = { id: number; phrase: string; ending: string };
type RawTask = { id: number; phrases: RawPhrase[] };
type RawData = { tasks: RawTask[] };

const RAW = raw as unknown as RawData;

function splitPhraseWithBlank(raw: string): { before: string; after: string } {
  const idx = raw.indexOf("_");
  if (idx === -1) return { before: raw, after: "" };
  return {
    before: raw.slice(0, idx),
    after: raw.slice(idx + 1).replace(/^\s+/, ""),
  };
}

export const TASKS: Task[] = RAW.tasks.map((t) => ({
  id: t.id,
  phrases: t.phrases.map((p) => {
    const { before, after } = splitPhraseWithBlank(p.phrase);
    return {
      id: `${t.id}-${p.id}`,
      before,
      after,
      correctEnding: p.ending,
    };
  }),
}));
