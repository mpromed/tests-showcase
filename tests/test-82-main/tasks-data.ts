import rawData from "./tasks.json";

export type Task = {
  id: number;
  correctImages: string[];
  images: string[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export const INSTRUCTION = "Найдите все изображения";
export const GRID_COLS = 10;
export const GRID_ROWS = 10;
export const GRID_SIZE = GRID_COLS * GRID_ROWS;
export const MIN_CORRECT_COPIES = 3;

export function getImageSrc(image: string) {
  return `/tests/test-82-main/images/${image}`;
}

export function imageLabel(image: string) {
  const base = image.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+_/, "") || base;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function isCorrectImage(task: Task, image: string) {
  return task.correctImages.includes(image);
}

export function buildGameGrid(task: Task): string[] {
  const pool = task.images.length > 0 ? task.images : task.correctImages;
  const grid: string[] = [];

  for (const image of task.correctImages) {
    for (let i = 0; i < MIN_CORRECT_COPIES; i += 1) {
      grid.push(image);
    }
  }

  while (grid.length < GRID_SIZE) {
    const image = pool[Math.floor(Math.random() * pool.length)];
    grid.push(image);
  }

  return shuffle(grid.slice(0, GRID_SIZE));
}

export function countTargetCells(grid: string[], task: Task) {
  return grid.filter((image) => isCorrectImage(task, image)).length;
}
