import raw from "./tasks.json";

export type PhraseDef = {
  id: number;
  phrase: string;
  correctEnding: string;
};

export type CardDef = {
  id: number;
  phrases: PhraseDef[];
};

export type TaskDef = {
  id: number;
  endings: string[];
  cards: CardDef[];
};

type RawPhrase = { id: number; phrase: string; correctItem: string };
type RawCard = { id: number; phrases: RawPhrase[] };
type RawTask = { id: number; items: string[]; cards: RawCard[] };

export const TASKS: TaskDef[] = (raw as unknown as RawTask[]).map((task) => ({
  id: task.id,
  endings: task.items,
  cards: task.cards.map((card) => ({
    id: card.id,
    phrases: card.phrases.map((p) => ({
      id: p.id,
      phrase: p.phrase,
      correctEnding: p.correctItem,
    })),
  })),
}));
