"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  COLUMNS,
  FEEDBACK_MS,
  INSTRUCTION,
  SLOTS_PER_COLUMN,
  TASKS,
  formatColumnTitle,
  getTaskPictures,
  lettersMatchWord,
  shuffleLetters,
  type ColumnKey,
  type Difficulty,
  type PictureItem,
} from "./tasks-data";

type CellState = {
  itemId: string | null;
  status: "empty" | "assembling" | "correct" | "incorrect";
  letters: string[];
};

type Cells = Record<ColumnKey, CellState[]>;

function emptyCells(): Cells {
  const make = (): CellState[] =>
    Array.from({ length: SLOTS_PER_COLUMN }, () => ({
      itemId: null,
      status: "empty" as const,
      letters: [],
    }));
  return { first: make(), middle: make(), last: make() };
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function cellStyle(status: CellState["status"], selectedLetter: boolean) {
  if (status === "correct") {
    return { border: "2px solid #10b981", background: "#BDFBDE" };
  }
  if (status === "incorrect") {
    return { border: "2px solid #ef4444", background: "#FFD6D6" };
  }
  if (status === "assembling") {
    return { border: "2px solid #5540F0", background: "#eef2ff" };
  }
  if (selectedLetter) {
    return { border: "2px solid #00CED1", background: "#e6fffe" };
  }
  return { border: "2px solid #D1D5DB", background: "#F8F9FA" };
}

export default function Test94Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [pictures, setPictures] = useState<PictureItem[]>([]);
  const [cells, setCells] = useState<Cells>(emptyCells);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLetter, setSelectedLetter] = useState<number | null>(null);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);

  const task = TASKS[taskIndex];
  const isLastTask = taskIndex >= TASKS.length - 1;

  const byId = useMemo(() => {
    const map = new Map<string, PictureItem>();
    for (const p of pictures) map.set(p.id, p);
    return map;
  }, [pictures]);

  const usedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const col of COLUMNS) {
      for (const cell of cells[col]) {
        if (cell.itemId) ids.add(cell.itemId);
      }
    }
    return ids;
  }, [cells]);

  const visiblePictures = pictures.filter((p) => !usedIds.has(p.id));
  const placedCorrect = COLUMNS.reduce(
    (sum, col) => sum + cells[col].filter((c) => c.status === "correct").length,
    0,
  );

  const clearFlashTimer = useCallback(() => {
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  const resetRound = useCallback(
    (idx = taskIndex) => {
      clearFlashTimer();
      const nextTask = TASKS[idx];
      setPictures(nextTask ? getTaskPictures(nextTask) : []);
      setCells(emptyCells());
      setSelectedId(null);
      setSelectedLetter(null);
      setCaptions({});
      setReadyToProceed(false);
    },
    [taskIndex, clearFlashTimer],
  );

  useEffect(() => {
    resetRound(taskIndex);
  }, [taskIndex, difficulty, resetRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearFlashTimer(), [clearFlashTimer]);

  const finishIfComplete = useCallback((nextCells: Cells) => {
    const done = COLUMNS.every((col) => nextCells[col].every((c) => c.status === "correct"));
    if (done) setReadyToProceed(true);
  }, []);

  const handlePictureClick = (id: string) => {
    if (readyToProceed) return;
    const assembling = COLUMNS.some((col) => cells[col].some((c) => c.status === "assembling"));
    if (assembling) return;
    setSelectedId((prev) => (prev === id ? null : id));
    setSelectedLetter(null);
  };

  const applyWrongEasy = (column: ColumnKey, slot: number, item: PictureItem) => {
    setIncorrectCount((c) => c + 1);
    setCells((prev) => {
      const next: Cells = {
        first: [...prev.first],
        middle: [...prev.middle],
        last: [...prev.last],
      };
      next[column] = [...next[column]];
      next[column][slot] = { itemId: item.id, status: "incorrect", letters: [] };
      return next;
    });
    setSelectedId(null);

    clearFlashTimer();
    flashTimerRef.current = window.setTimeout(() => {
      setCells((prev) => {
        const next: Cells = {
          first: [...prev.first],
          middle: [...prev.middle],
          last: [...prev.last],
        };
        next[column] = [...next[column]];
        next[column][slot] = { itemId: null, status: "empty", letters: [] };
        return next;
      });
    }, FEEDBACK_MS);
  };

  const applyCorrect = (column: ColumnKey, slot: number, item: PictureItem) => {
    setCorrectCount((c) => c + 1);
    setCells((prev) => {
      const next: Cells = {
        first: [...prev.first],
        middle: [...prev.middle],
        last: [...prev.last],
      };
      next[column] = [...next[column]];
      next[column][slot] = { itemId: item.id, status: "correct", letters: [] };
      finishIfComplete(next);
      return next;
    });
    setSelectedId(null);
    setSelectedLetter(null);
  };

  const handleCellClick = (column: ColumnKey, slot: number) => {
    if (readyToProceed) return;
    const cell = cells[column][slot];
    if (!cell || cell.status === "correct" || cell.status === "incorrect") return;
    if (cell.status === "assembling") return;
    if (!selectedId) return;

    const item = byId.get(selectedId);
    if (!item) return;

    if (difficulty === "easy" || captions[item.id]) {
      if (item.column === column) applyCorrect(column, slot, item);
      else applyWrongEasy(column, slot, item);
      return;
    }

    setCells((prev) => {
      const next: Cells = {
        first: [...prev.first],
        middle: [...prev.middle],
        last: [...prev.last],
      };
      next[column] = [...next[column]];
      next[column][slot] = {
        itemId: item.id,
        status: "assembling",
        letters: shuffleLetters(item.word),
      };
      return next;
    });
    setSelectedId(null);
    setSelectedLetter(null);
  };

  const handleLetterClick = (column: ColumnKey, slot: number, letterIndex: number) => {
    const cell = cells[column][slot];
    if (!cell || cell.status !== "assembling" || !cell.itemId) return;
    const item = byId.get(cell.itemId);
    if (!item) return;

    if (selectedLetter === null) {
      setSelectedLetter(letterIndex);
      return;
    }

    if (selectedLetter === letterIndex) {
      setSelectedLetter(null);
      return;
    }

    const letters = [...cell.letters];
    [letters[selectedLetter], letters[letterIndex]] = [letters[letterIndex], letters[selectedLetter]];
    setSelectedLetter(null);

    if (!lettersMatchWord(letters, item.word)) {
      setCells((prev) => {
        const next: Cells = {
          first: [...prev.first],
          middle: [...prev.middle],
          last: [...prev.last],
        };
        next[column] = [...next[column]];
        next[column][slot] = { ...cell, letters };
        return next;
      });
      return;
    }

    if (item.column === column) {
      applyCorrect(column, slot, item);
      return;
    }

    setIncorrectCount((c) => c + 1);
    setCaptions((prev) => ({ ...prev, [item.id]: item.word }));
    setCells((prev) => {
      const next: Cells = {
        first: [...prev.first],
        middle: [...prev.middle],
        last: [...prev.last],
      };
      next[column] = [...next[column]];
      next[column][slot] = { itemId: item.id, status: "incorrect", letters };
      return next;
    });

    clearFlashTimer();
    flashTimerRef.current = window.setTimeout(() => {
      setCells((prev) => {
        const next: Cells = {
          first: [...prev.first],
          middle: [...prev.middle],
          last: [...prev.last],
        };
        next[column] = [...next[column]];
        next[column][slot] = { itemId: null, status: "empty", letters: [] };
        return next;
      });
    }, FEEDBACK_MS);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    setReadyToProceed(false);
    if (taskIndex < TASKS.length - 1) setTaskIndex((i) => i + 1);
  };

  const handleFinish = () => {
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
  };

  if (!task) return null;

  const imageUrl = (file: string) => `/tests/${config.id}/media/images/${file}`;

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-3 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
              disabled={readyToProceed}
            >
              <option value="easy">Лёгкий</option>
              <option value="hard">Сложный</option>
            </select>
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {TASKS.length}
              {pictures.length > 0 ? ` · ${placedCorrect}/${pictures.length}` : ""}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-sm font-semibold text-green-600 sm:text-base">✓ {correctCount}</span>
            <span className="text-sm font-semibold text-red-600 sm:text-base">✗ {incorrectCount}</span>
            <span className="font-mono text-sm sm:text-base">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(0.95rem,2.4vw,1.35rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col rounded-2xl border border-gray-200 bg-white p-2 shadow sm:p-3">
            <div className="mb-2 grid shrink-0 grid-cols-4 gap-1 sm:mb-3 sm:gap-2">
              {pictures.map((p) => {
                const hidden = usedIds.has(p.id);
                const selected = selectedId === p.id;
                const caption = captions[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePictureClick(p.id)}
                    disabled={hidden || readyToProceed}
                    className="flex min-h-0 flex-col items-center justify-center rounded-lg p-0.5 disabled:cursor-default"
                    style={{
                      border: selected ? "2px solid #5540F0" : "2px solid transparent",
                      background: selected ? "#eef2ff" : "transparent",
                      visibility: hidden ? "hidden" : "visible",
                      pointerEvents: hidden ? "none" : "auto",
                    }}
                    aria-label={caption || "Картинка"}
                  >
                    <img
                      src={imageUrl(p.image)}
                      alt=""
                      className="h-[clamp(36px,9vh,72px)] w-auto max-w-full object-contain"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallback) {
                          img.dataset.fallback = "1";
                          img.src = "/placeholder.svg";
                        }
                      }}
                    />
                    {caption ? (
                      <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold text-slate-700 sm:text-xs">
                        {caption}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 sm:gap-3">
              {COLUMNS.map((column) => (
                <div key={column} className="flex min-h-0 min-w-0 flex-col">
                  <div className="mb-1 shrink-0 truncate text-center font-mono text-[11px] font-bold tracking-wide text-slate-700 sm:text-sm">
                    {formatColumnTitle(task.letter, column)}
                  </div>
                  <div className="flex min-h-0 flex-1 flex-col gap-1">
                    {cells[column].map((cell, slot) => {
                      const item = cell.itemId ? byId.get(cell.itemId) : null;
                      const clickable =
                        !readyToProceed &&
                        Boolean(selectedId) &&
                        cell.status === "empty";
                      const style = {
                        ...cellStyle(cell.status, false),
                        cursor: clickable ? "pointer" : "default",
                        boxSizing: "border-box" as const,
                        minHeight: "clamp(28px, 6.2vh, 44px)",
                      };

                      if (cell.status === "assembling") {
                        return (
                          <div
                            key={`${column}-${slot}`}
                            className="flex min-h-0 flex-1 items-center justify-center rounded-lg px-1 py-0.5"
                            style={style}
                          >
                            <div className="flex flex-wrap items-center justify-center gap-0.5">
                              {cell.letters.map((letter, letterIndex) => (
                                <button
                                  key={`${column}-${slot}-${letterIndex}`}
                                  type="button"
                                  onClick={() => handleLetterClick(column, slot, letterIndex)}
                                  className="inline-flex h-6 min-w-6 items-center justify-center rounded px-1 text-xs font-bold sm:h-7 sm:min-w-7 sm:text-sm"
                                  style={{
                                    border:
                                      selectedLetter === letterIndex
                                        ? "2px solid #5540F0"
                                        : "1px solid #94a3b8",
                                    background: selectedLetter === letterIndex ? "#ddd6fe" : "#fff",
                                  }}
                                >
                                  {letter}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={`${column}-${slot}`}
                          type="button"
                          onClick={() => handleCellClick(column, slot)}
                          disabled={!clickable}
                          className="flex min-h-0 flex-1 items-center justify-center rounded-lg px-1 py-0.5"
                          style={style}
                        >
                          {item ? (
                            <span className="truncate text-[11px] font-semibold sm:text-sm">{item.word}</span>
                          ) : (
                            <span className="text-slate-300"> </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {readyToProceed ? (
          <div className="mt-2 flex shrink-0 justify-center sm:mt-3">
            <button
              type="button"
              onClick={isLastTask ? handleFinish : handleNextTask}
              className="rounded-full border-0 bg-emerald-500 px-6 py-2 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-lg"
            >
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
