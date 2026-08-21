import rawData from "./tasks.json";

export type Task = {
  id: number;
  cells: number[];
};

export const INSTRUCTION = "Найдите числа от 1 до 25";
export const GRID_SIZE = 5;
export const TARGET_MAX = 25;
export const FLASH_MS = 350;

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;
