"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks } from "./tasks-data";

const GAME_TITLE = "Найдите слова на букву К среди букв";

type RowModel = {
  id: number;
  letters: string[];
  targetIndexes: Set<number>;
};

type RowUiState = {
  selectedIndexes: Set<number>;
  status: "idle" | "done" | "error";
};

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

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
  rows,
  onRowCorrect,
  onRowIncorrect,
  onTaskCompleted,
}: {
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

  function clearSelection(rowIndex: number) {
    setRowStateByIndex((prev) => ({
      ...prev,
      [rowIndex]: { ...prev[rowIndex], selectedIndexes: new Set<number>() },
    }));
  }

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
    <div className="rounded-xl bg-white p-6 shadow md:p-8">
      <h2 className="mb-6 text-center text-2xl font-semibold">{GAME_TITLE}</h2>

      <div className="space-y-2">
        {rows.map((row, rowIndex) => {
          const ui = rowStateByIndex[rowIndex];
          const isActive = rowIndex === activeRowIndex;
          const isDone = ui?.status === "done";
          const isError = ui?.status === "error";
          const isBlocked = !isActive || isDone;

          const rowClassName = [
            "flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 transition-colors duration-200",
            isDone ? "border-green-500 bg-green-50" : "",
            isError ? "border-red-500 bg-red-50" : "",
            !isDone && !isError ? "border-gray-200 bg-white" : "",
            !isActive && !isDone ? "opacity-40" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <div key={`${row.id}-${rowIndex}`} className={rowClassName}>
              <div className="flex flex-nowrap items-center gap-1 overflow-x-auto">
                {row.letters.map((letter, letterIndex) => {
                  const selected = ui?.selectedIndexes?.has(letterIndex) ?? false;
                  const letterBtnClass = [
                    "h-8 w-8 shrink-0 rounded-lg border-2 text-base font-bold transition-colors duration-200",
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
                  "rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-200",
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

export default function Test54Main({ config, onComplete }: TestComponentProps) {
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
    return (currentTask.lettersList || [])
      .slice(0, 10)
      .map((r) => buildRowModelFromData(r));
  }, [currentTask]);

  useEffect(() => {
    // общий таймер теста — поведение как в test-02-main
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
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      {/* Header (UI/functionality aligned with test-02-main timer) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={currentTaskIndex}
            onChange={(e) => handleTaskSelect(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {tasks.map((t, idx) => (
              <option key={t.id} value={idx}>
                Задание {t.id}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {currentTask.id} из {tasks.length}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-semibold text-green-600">✓ {correctCount}</span>
          <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
          <span className="font-mono">
            {formatTime(Math.floor(elapsedMs / 1000))}
          </span>
          <button
            type="button"
            onClick={finishTest}
            className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
          >
            Завершить тест
          </button>
        </div>
      </div>

      <TaskBody
        key={currentTaskIndex}
        rows={rows}
        onRowCorrect={() => setCorrectCount((c) => c + 1)}
        onRowIncorrect={() => setIncorrectCount((c) => c + 1)}
        onTaskCompleted={() => setTaskCompleted(true)}
      />

      {taskCompleted && !isLastTask && (
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
          <button
            type="button"
            onClick={goNextTask}
            className="transition-[filter] hover:brightness-95 active:brightness-90"
            style={{
              height: 50,
              minWidth: 240,
              padding: "0 28px",
              borderRadius: 999,
              background: "#10b981",
              color: "#ffffff",
              fontWeight: 400,
              fontSize: 24,
              lineHeight: 1,
              border: "0",
              cursor: "pointer",
            }}
          >
            Дальше &gt;
          </button>
        </div>
      )}

      {taskCompleted && isLastTask && (
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
          <button
            type="button"
            onClick={finishTest}
            className="transition-[filter] hover:brightness-95 active:brightness-90"
            style={{
              height: 50,
              minWidth: 240,
              padding: "0 28px",
              borderRadius: 999,
              background: "#10b981",
              color: "#ffffff",
              fontWeight: 400,
              fontSize: 24,
              lineHeight: 1,
              border: "0",
              cursor: "pointer",
            }}
          >
            Завершить
          </button>
        </div>
      )}
    </div>
  );
}

