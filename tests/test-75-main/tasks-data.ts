import rawData from "./tasks.json";

export type Task = {
  id: number;
  images: string[];
  extraImages: string[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export const FIGURE_COUNT_OPTIONS = [3, 4, 5] as const;

export const GRID_ROWS = 2;
export const GRID_COLS = 5;
export const GRID_SIZE = GRID_ROWS * GRID_COLS;

export function getImageSrc(image: string) {
  return `/tests/test-75-main/images/${image}`;
}

export function imageLabel(image: string) {
  const base = image.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+_/, "") || base;
}
