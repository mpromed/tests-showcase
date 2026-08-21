import rawData from "./tasks.json";

export type AnswerOption = "ДА" | "НЕТ";

export type Task = {
  id: number;
  phrase: string;
  audio: string;
  answer: AnswerOption;
};

export const INSTRUCTION = "Это верно?";

export const ANSWER_OPTIONS: AnswerOption[] = ["ДА", "НЕТ"];

export const MAX_LISTENS_PER_TASK = 2;

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;
