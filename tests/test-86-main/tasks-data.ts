import rawData from "./tasks.json";

export type AnswerOption = "БЫЛО" | "СЕЙЧАС" | "БУДЕТ";

export type Phrase = {
  phrase: string;
  audio: string;
  answer: AnswerOption;
};

export type Task = {
  id: number;
  phrases: Phrase[];
};

export const INSTRUCTION = "Выберите";

export const ANSWER_OPTIONS: AnswerOption[] = ["БЫЛО", "СЕЙЧАС", "БУДЕТ"];

export const MAX_ATTEMPTS = 2;
export const MAX_LISTENS_PER_ATTEMPT = 2;

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function pickRandomPhrase(task: Task): Phrase {
  const index = Math.floor(Math.random() * task.phrases.length);
  return task.phrases[index] ?? task.phrases[0]!;
}
