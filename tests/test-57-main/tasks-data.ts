import raw from "./tasks.json";

export type ActionCard = {
  id: number;
  word: string;
  answers: string[];
};

export type ActionExercise = {
  id: number;
  cards: ActionCard[];
};

type RawCard = { id: number; word: string; answers: string[] };
type RawTask = { id: number; cards: RawCard[] };

export const exercises: ActionExercise[] = (raw as unknown as RawTask[]).map((task) => ({
  id: task.id,
  cards: task.cards.map((c) => ({
    id: c.id,
    word: c.word,
    answers: [...c.answers],
  })),
}));
