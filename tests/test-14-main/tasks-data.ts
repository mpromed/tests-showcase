import tasksRaw from "./tasks.json";

export type PhraseItem = { phrase: string; image: string };
export type TaskItem = { id: number; phrases: PhraseItem[] };
export type LevelData = { id: number; tasks: TaskItem[] };

export const LEVELS = (tasksRaw as { levels: LevelData[] }).levels;

export type DifficultyPreset = {
  id: string;
  level: 1 | 2 | 3;
  pictureCount: 2 | 3 | 4;
  label: string;
};

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  { id: "1-2", level: 1, pictureCount: 2, label: "Сложность 1 - 2 картинки" },
  { id: "1-3", level: 1, pictureCount: 3, label: "Сложность 1 - 3 картинки" },
  { id: "1-4", level: 1, pictureCount: 4, label: "Сложность 1 - 4 картинки" },
  { id: "2-2", level: 2, pictureCount: 2, label: "Сложность 2 - 2 картинки" },
  { id: "2-3", level: 2, pictureCount: 3, label: "Сложность 2 - 3 картинки" },
  { id: "2-4", level: 2, pictureCount: 4, label: "Сложность 2 - 4 картинки" },
  { id: "3-2", level: 3, pictureCount: 2, label: "Сложность 3 - 2 картинки" },
  { id: "3-3", level: 3, pictureCount: 3, label: "Сложность 3 - 3 картинки" },
  { id: "3-4", level: 3, pictureCount: 4, label: "Сложность 3 - 4 картинки" },
];

/** Убирает пояснения в скобках и лишние точки. */
export function cleanPhrase(phrase: string): string {
  return phrase
    .replace(/\s*\*?\([^)]*\)\*?/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.+$/g, "")
    .trim();
}

export function getTasksForLevel(level: 1 | 2 | 3): TaskItem[] {
  return LEVELS.find((l) => l.id === level)?.tasks ?? [];
}

export function getImageSrc(image: string): string {
  return `/tests/test-14-main/images/${encodeURIComponent(image)}`;
}
