import rawData from "./tasks.json";

export type Task = {
  id: number;
  images: string[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export const FIGURE_COUNT_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10] as const;

export function getImageSrc(image: string) {
  return `/tests/test-73-main/images/${image}`;
}

export function imageLabel(image: string) {
  const base = image.replace(/\.[^.]+$/, "");
  return base.replace(/^\d+_/, "") || base;
}
