"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks, getImageSrc, type CorrectWord } from "./tasks-data";

type RowModel = {
  id: number;
  letters: string[];
  targetIndexes: Set<number>;
};

type RowUiState = {
  selectedIndexes: Set<number>;
  status: "idle" | "done" | "error";
};

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const LETTER_CELL_SIZE =
  "h-[clamp(1.375rem,3.6vw,2rem)] w-[clamp(1.375rem,3.6vw,2rem)] text-[clamp(0.75rem,2vw,1rem)]";

function findNextNonOverlappingOccurrence(
  haystack: string,
  needle: string,
  occupied: Set<number>,
) {
  if (!needle) return null;
  let start = 0;
  while (start <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, start);
    if (idx === -1) return null;
    let overlaps = false;
    for (let i = 0; i < needle.length; i += 1) {
      if (occupied.has(idx + i)) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) return idx;
    start = idx + 1;
  }
  return null;
}

function buildRowModelFromData(row: {
  id: number;
  letters: string;
  words: string[];
}): RowModel {
  const letters = Array.from((row.letters || "").toLowerCase());
  const haystack = letters.join("");

  const targetIndexes = new Set<number>();
  const occupied = new Set<number>();
  for (const w of row.words || []) {
    const needle = (w || "").toLowerCase();
    const idx = findNextNonOverlappingOccurrence(haystack, needle, occupied);
    if (idx == null) continue;
    for (let i = 0; i < needle.length; i += 1) {
      targetIndexes.add(idx + i);
      occupied.add(idx + i);
    }
  }

  return { id: row.id, letters, targetIndexes };
}

function isSelectionCorrect(selected: Set<number>, target: Set<number>) {
  if (selected.size !== target.size) return false;
  for (const idx of target) if (!selected.has(idx)) return false;
  return true;
}

function createInitialRowUiState(rows: RowModel[]): Record<number, RowUiState> {
  const state: Record<number, RowUiState> = {};
  for (let i = 0; i < rows.length; i += 1) {
    state[i] = { selectedIndexes: new Set<number>(), status: "idle" };
  }
  return state;
}

function TaskBody({
  correctWords,
  rows,
  onRowCorrect,
  onRowIncorrect,
  onTaskCompleted,
}: {
  correctWords: CorrectWord[];
  rows: RowModel[];
  onRowCorrect: () => void;
  onRowIncorrect: () => void;
  onTaskCompleted: () => void;
}) {
  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [rowStateByIndex, setRowStateByIndex] = useState<Record<number, RowUiState>>(() =>
    createInitialRowUiState(rows),
  );

  const onRowCorrectRef = useRef(onRowCorrect);
  const onRowIncorrectRef = useRef(onRowIncorrect);
  const onTaskCompletedRef = useRef(onTaskCompleted);
  onRowCorrectRef.current = onRowCorrect;
  onRowIncorrectRef.current = onRowIncorrect;
  onTaskCompletedRef.current = onTaskCompleted;

  function flashRowError(rowIndex: number) {
    setRowStateByIndex((prev) => ({
      ...prev,
      [rowIndex]: { ...prev[rowIndex], status: "error" },
    }));
    window.setTimeout(() => {
      setRowStateByIndex((prev) => ({
        ...prev,
        [rowIndex]: { ...prev[rowIndex], status: "idle" },
      }));
    }, 500);
  }

  function toggleLetter(rowIndex: number, letterIndex: number) {
    if (rowIndex !== activeRowIndex) return;
    const current = rowStateByIndex[rowIndex];
    if (!current || current.status === "done") return;

    setRowStateByIndex((prev) => {
      const row = prev[rowIndex];
      const nextSelected = new Set(row.selectedIndexes);
      if (nextSelected.has(letterIndex)) nextSelected.delete(letterIndex);
      else nextSelected.add(letterIndex);
      return { ...prev, [rowIndex]: { ...row, selectedIndexes: nextSelected } };
    });
  }

  function handleDone(rowIndex: number) {
    if (rowIndex !== activeRowIndex) return;
    const model = rows[rowIndex];
    const state = rowStateByIndex[rowIndex];
    if (!model || !state) return;

    const correct = isSelectionCorrect(state.selectedIndexes, model.targetIndexes);
    if (!correct) {
      onRowIncorrectRef.current();
      flashRowError(rowIndex);
      return;
    }

    onRowCorrectRef.current();
    setRowStateByIndex((prev) => ({
      ...prev,
      [rowIndex]: { ...prev[rowIndex], status: "done" },
    }));

    if (rowIndex < rows.length - 1) {
      setActiveRowIndex(rowIndex + 1);
    } else {
      window.setTimeout(() => {
        onTaskCompletedRef.current();
      }, 350);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
      <div className="mb-1.5 flex shrink-0 flex-wrap items-end justify-center gap-2 sm:mb-2 sm:gap-4 md:gap-6">
        {correctWords.map((item) => (
          <div key={item.word} className="flex flex-col items-center gap-0.5 sm:gap-1">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border-2 border-gray-200 bg-slate-50 sm:h-16 sm:w-16 md:h-20 md:w-20 md:rounded-xl">
              <img
                src={getImageSrc(item.image)}
                alt={item.word}
                loading="lazy"
                decoding="async"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <span className="text-xs font-medium text-slate-900 sm:text-sm md:text-base">{item.word}</span>
          </div>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto sm:space-y-1.5">
        {rows.map((row, rowIndex) => {
          const ui = rowStateByIndex[rowIndex];
          const isActive = rowIndex === activeRowIndex;
          const isDone = ui?.status === "done";
          const isError = ui?.status === "error";
          const isBlocked = !isActive || isDone;

          const rowClassName = [
            "flex items-center justify-between gap-1 rounded-lg border-2 px-1.5 py-0.5 transition-colors duration-200 sm:gap-2 sm:rounded-xl sm:px-2 sm:py-1 md:px-3",
            isDone ? "border-green-500 bg-green-50" : "",
            isError ? "border-red-500 bg-red-50" : "",
            !isDone && !isError ? "border-gray-200 bg-white" : "",
            !isActive && !isDone ? "opacity-40" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <div key={`${row.id}-${rowIndex}`} className={rowClassName}>
              <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 overflow-x-auto sm:gap-1">
                {row.letters.map((letter, letterIndex) => {
                  const selected = ui?.selectedIndexes?.has(letterIndex) ?? false;
                  const letterBtnClass = [
                    "flex shrink-0 items-center justify-center rounded-lg border-2 font-bold transition-colors duration-200",
                    LETTER_CELL_SIZE,
                    isBlocked ? "cursor-not-allowed" : "cursor-pointer",
                    selected ? "border-blue-500 bg-blue-500 text-white" : "",
                    !selected ? "border-gray-300 bg-white hover:border-indigo-400" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={`${rowIndex}-${letterIndex}`}
                      type="button"
                      onClick={() => toggleLetter(rowIndex, letterIndex)}
                      disabled={isBlocked}
                      className={letterBtnClass}
                      aria-label={`Буква ${letter}`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleDone(rowIndex)}
                disabled={!isActive || isDone}
                className={[
                  "shrink-0 rounded-lg px-2 py-1 text-xs font-semibold transition-colors duration-200 sm:px-3 sm:py-1.5 sm:text-sm",
                  isActive && !isDone
                    ? "bg-gray-800 text-white hover:bg-gray-900"
                    : "cursor-not-allowed bg-gray-200 text-gray-500",
                ].join(" ")}
              >
                ✓ Готово
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Test68Main({ config, onComplete }: TestComponentProps) {
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [taskCompleted, setTaskCompleted] = useState(false);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);

  const currentTask = tasks[currentTaskIndex];

  const rows = useMemo(() => {
    if (!currentTask) return [];
    const words = currentTask.correctWords.map((item) => item.word);
    return (currentTask.lettersList || [])
      .slice(0, 10)
      .map((letters, index) =>
        buildRowModelFromData({
          id: index + 1,
          letters,
          words,
        }),
      );
  }, [currentTask]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;

    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);

    return () => window.clearInterval(t);
  }, []);

  function finishTest() {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount,
      incorrectCount,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  }

  const isLastTask = currentTaskIndex >= tasks.length - 1;

  function goNextTask() {
    if (isLastTask) return;
    setCurrentTaskIndex((i) => i + 1);
    setTaskCompleted(false);
  }

  function handleTaskSelect(nextIndex: number) {
    setCurrentTaskIndex(nextIndex);
    setTaskCompleted(false);
  }

  if (!currentTask) return null;

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pb-2 pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={currentTaskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {currentTask.id} из {tasks.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-sm font-semibold text-green-600 sm:text-base">✓ {correctCount}</span>
            <span className="text-sm font-semibold text-red-600 sm:text-base">✗ {incorrectCount}</span>
            <span className="font-mono text-sm sm:text-base">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-6 sm:py-2 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <p className="mb-1 shrink-0 text-center text-[clamp(1rem,2.2vw,1.75rem)] font-medium leading-tight text-slate-900 sm:mb-2">
          Найди слово
        </p>

        <TaskBody
          key={currentTaskIndex}
          correctWords={currentTask.correctWords}
          rows={rows}
          onRowCorrect={() => setCorrectCount((c) => c + 1)}
          onRowIncorrect={() => setIncorrectCount((c) => c + 1)}
          onTaskCompleted={() => setTaskCompleted(true)}
        />

        {taskCompleted && !isLastTask && (
          <div className="mt-1.5 flex shrink-0 justify-center sm:mt-2">
            <button
              type="button"
              onClick={goNextTask}
              className="h-10 min-w-[10rem] rounded-full border-0 bg-[#10b981] px-6 text-lg font-normal leading-none text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:h-12 sm:min-w-[15rem] sm:text-2xl"
            >
              Дальше &gt;
            </button>
          </div>
        )}

        {taskCompleted && isLastTask && (
          <div className="mt-1.5 flex shrink-0 justify-center sm:mt-2">
            <button
              type="button"
              onClick={finishTest}
              className="h-10 min-w-[10rem] rounded-full border-0 bg-[#10b981] px-6 text-lg font-normal leading-none text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:h-12 sm:min-w-[15rem] sm:text-2xl"
            >
              Завершить
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
