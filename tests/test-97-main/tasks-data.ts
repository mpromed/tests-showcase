import rawData from "./tasks.json";

export type Task = {
  id: number;
  question: string;
  answers: [string, string, string] | string[];
  correctAnswer: string;
};

export const INSTRUCTION = "Прочитайте задачу и выберите правильный ответ";

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export type DialStatus = "none" | "correct" | "incorrect";

export function parseTime(value: string): { hours: number; minutes: number } {
  const [hRaw, mRaw] = String(value ?? "").trim().split(":");
  const hours = Math.max(0, Math.min(23, Number.parseInt(hRaw ?? "0", 10) || 0));
  const minutes = Math.max(0, Math.min(59, Number.parseInt(mRaw ?? "0", 10) || 0));
  return { hours, minutes };
}

export function clockHandAngles(time: string): { hourDeg: number; minuteDeg: number } {
  const { hours, minutes } = parseTime(time);
  const minuteDeg = minutes * 6;
  const hourDeg = (hours % 12) * 30 + minutes * 0.5;
  return { hourDeg, minuteDeg };
}

export function isCorrectAnswer(task: Task, time: string) {
  return String(time ?? "").trim() === String(task.correctAnswer ?? "").trim();
}
