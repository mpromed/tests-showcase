import rawData from "./tasks.json";

export type WordItem = {
  word: string;
  audio: string;
};

export type GroupButton = {
  targetWord: string;
  words: WordItem[];
};

export type Task = {
  id: number;
  buttons: GroupButton[];
};

export type QueueItem = WordItem & {
  targetWord: string;
};

export const TASKS: Task[] = (rawData as { tasks: Task[] }).tasks;

export const FEEDBACK_MS = 700;

export function getInstruction(task: Task) {
  const labels = task.buttons.map((b) => b.targetWord).filter(Boolean);
  if (labels.length >= 2) {
    return `«Выберите», ниже две «кнопки» с надписями: на одной «${labels[0]}», на другой — «${labels[1]}»`;
  }
  return "Выберите";
}

export function buildShuffledQueue(task: Task): QueueItem[] {
  const items: QueueItem[] = [];
  for (const button of task.buttons) {
    for (const word of button.words) {
      items.push({
        word: word.word,
        audio: word.audio,
        targetWord: button.targetWord,
      });
    }
  }

  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Ответ правильный, только если произнесённое слово входит в words
 * того же объекта buttons[], у которого targetWord совпадает с выбранной кнопкой.
 */
export function isCorrectGroupAnswer(task: Task, spokenWord: string, selectedTargetWord: string) {
  const group = task.buttons.find((b) => b.targetWord === selectedTargetWord);
  if (!group) return false;
  return group.words.some((w) => w.word === spokenWord);
}
