import rawData from "./tasks.json";

export type Task = {
  id: number;
  baseImages: string[];
  targetImages: string[];
  hardImages: string[];
};

export const tasks: Task[] = (rawData as { tasks: Task[] }).tasks;

export function getImageSrc(image: string) {
  return `/tests/test-72-main/images/${image}`;
}

export function imageLabel(image: string) {
  const base = image.replace(/\.[^.]+$/, "");
  const parts = base.split("_");
  return parts.slice(1).join(" ") || base;
}
