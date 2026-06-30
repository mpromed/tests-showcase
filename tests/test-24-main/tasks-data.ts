import raw from "./tasks.json";

export type PhraseCorrect = {
  who?: string;
  verb?: string;
  object?: string;
  tool?: string;
  place?: string;
  whom?: string;
  what_kind?: string;
  from_what?: string;
  how?: string;
  where_to?: string;
  where?: string;
  when?: string;
  with_what?: string;
  on_what?: string;
};

export type Task = {
  id: number;
  hints: string[];
  phrases: { id: number; correct: PhraseCorrect }[];
};

/** Источник: `c:\work\Разработка тестов\14 test24\data24.json` */
export const tasks: Task[] = raw as Task[];
