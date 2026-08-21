import rawData from "./tasks.json";

export type Question = {
  question: string;
  answers: [string, string] | string[];
  correctAnswer: string;
};

export type Task = {
  id: number;
  text: string;
  audio: string;
  questions: Question[];
};

export const INSTRUCTION = "Послушайте текст и ответьте на вопросы";
export const FEEDBACK_MS = 800;

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export function isCorrectAnswer(question: Question, answer: string) {
  return String(answer ?? "").trim() === String(question.correctAnswer ?? "").trim();
}
