import rawData from "./tasks.json";

export type Task = {
  id: number;
  image: string;
};

export const INSTRUCTION = "Соберите картинку";

export const GRID_SIZES = [2, 3, 4, 5, 6, 7] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export type GameMode = "with_sample" | "without_sample";

export const SWAP_MS = 280;

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export function isSolved(order: number[]) {
  return order.every((tileId, index) => tileId === index);
}

/** Fisher–Yates shuffle that is guaranteed not to be the solved state. */
export function shuffleTiles(count: number): number[] {
  const base = Array.from({ length: count }, (_, i) => i);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const arr = [...base];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (!isSolved(arr)) return arr;
  }

  // Fallback: swap first two if somehow still solved
  const fallback = [...base];
  if (fallback.length >= 2) {
    [fallback[0], fallback[1]] = [fallback[1], fallback[0]];
  }
  return fallback;
}

export function tileBackgroundStyle(tileId: number, gridSize: number, imageUrl: string) {
  const row = Math.floor(tileId / gridSize);
  const col = tileId % gridSize;
  const step = gridSize <= 1 ? 0 : 100 / (gridSize - 1);

  return {
    backgroundImage: `url(${imageUrl})`,
    backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
    backgroundPosition: `${col * step}% ${row * step}%`,
    backgroundRepeat: "no-repeat" as const,
  };
}
