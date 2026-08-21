import rawData from "./tasks.json";

export type Task = {
  id: number;
  targetTime: string;
  dialTimes: [string, string, string] | string[];
};

export const INSTRUCTION = "Выберите часы, которые показывают такое же время";

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export type DialStatus = "none" | "correct" | "incorrect";

export function parseTime(value: string): { hours: number; minutes: number } {
  const [hRaw, mRaw] = String(value ?? "").trim().split(":");
  const hours = Math.max(0, Math.min(23, Number.parseInt(hRaw ?? "0", 10) || 0));
  const minutes = Math.max(0, Math.min(59, Number.parseInt(mRaw ?? "0", 10) || 0));
  return { hours, minutes };
}

/** Углы стрелок в градусах (0 = 12 часов, по часовой). */
export function clockHandAngles(time: string): { hourDeg: number; minuteDeg: number } {
  const { hours, minutes } = parseTime(time);
  const minuteDeg = minutes * 6;
  const hourDeg = (hours % 12) * 30 + minutes * 0.5;
  return { hourDeg, minuteDeg };
}

export function isCorrectDial(task: Task, dialIndex: number): boolean {
  const dial = task.dialTimes[dialIndex];
  if (!dial) return false;
  return String(dial).trim() === String(task.targetTime).trim();
}

export function findCorrectDialIndex(task: Task): number {
  const idx = task.dialTimes.findIndex((t) => String(t).trim() === String(task.targetTime).trim());
  return idx >= 0 ? idx : 0;
}
