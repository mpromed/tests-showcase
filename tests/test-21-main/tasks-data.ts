import raw from "./tasks.json";

export type TaskRaw = {
  id: number;
  heading: string;
  /** Текст с пропусками, обозначенными «_». */
  text: string;
  correctText: string;
};

export type Task = TaskRaw & {
  /** Уникальные буквы для заполнения пропусков в этом задании. */
  letters: string[];
};

function extractLetters(text: string, correctText: string): string[] {
  const seen = new Set<string>();
  const letters: string[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "_" || !correctText[i]) continue;
    const letter = correctText[i].toLocaleLowerCase("ru-RU");
    if (seen.has(letter)) continue;
    seen.add(letter);
    letters.push(letter);
  }
  return letters;
}

/** Источник: `c:\work\Разработка тестов\19 test21\data21.json` */
export const tasks: Task[] = (raw as TaskRaw[]).map((task) => ({
  ...task,
  letters: extractLetters(task.text, task.correctText),
}));
