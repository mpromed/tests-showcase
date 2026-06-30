import raw from "./tasks.json";

export type PhraseRow = {
  id: number;
  phrase: string;
  value: string;
};

export type PhraseTask = {
  id: number;
  phrases: PhraseRow[];
};

type RawTask = { id: number; phrases: { id: number; phrase: string; value: string }[] };

/** Источник: `c:\work\Разработка тестов\17 test67\data67.json` */
export const phraseTasks: PhraseTask[] = (raw as unknown as RawTask[]).map((task) => ({
  id: task.id,
  phrases: task.phrases.map((p) => ({ id: p.id, phrase: p.phrase, value: p.value })),
}));
