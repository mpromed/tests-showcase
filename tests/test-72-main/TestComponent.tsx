"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { getImageSrc, imageLabel, tasks, type Task } from "./tasks-data";

type Phase = "idle" | "memorize" | "match" | "feedback" | "complete";
type ShowTimeSec = 5 | 7 | 10;
type Level = 1 | 2;

const SHOW_TIME_OPTIONS: ShowTimeSec[] = [5, 7, 10];
const FEEDBACK_MS = 1200;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildBankGrid(task: Task, level: Level, rows: number): (string | null)[][] {
  const pool =
    level === 1
      ? shuffle([...task.targetImages])
      : shuffle([...task.targetImages, ...task.hardImages]);
  const cols = level === 1 ? 1 : 2;
  const grid: (string | null)[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null),
  );
  let idx = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols && idx < pool.length; c += 1) {
      grid[r][c] = pool[idx];
      idx += 1;
    }
  }
  return grid;
}

function clearImageFromGrid(grid: (string | null)[][], image: string) {
  return grid.map((row) => row.map((cell) => (cell === image ? null : cell)));
}

function placeImageBackInGrid(grid: (string | null)[][], image: string) {
  const next = grid.map((row) => [...row]);
  for (let r = 0; r < next.length; r += 1) {
    for (let c = 0; c < next[r].length; c += 1) {
      if (next[r][c] === null) {
        next[r][c] = image;
        return next;
      }
    }
  }
  return next;
}

const CELL_SIZE_CLASS = "h-[clamp(3rem,10vw,4.5rem)] w-[clamp(3rem,10vw,4.5rem)]";

function ShapeImage({
  image,
  selected,
  onClick,
  empty,
  status,
}: {
  image?: string | null;
  selected?: boolean;
  onClick?: () => void;
  empty?: boolean;
  status?: "correct" | "incorrect" | null;
}) {
  const borderClass =
    status === "correct"
      ? "border-green-500 bg-green-50"
      : status === "incorrect"
        ? "border-red-500 bg-red-50"
        : selected
          ? "border-indigo-500 bg-indigo-50"
          : empty
            ? "border-dashed border-gray-300 bg-gray-50"
            : "border-gray-200 bg-white hover:border-indigo-400";

  const cellClass = [
    `flex ${CELL_SIZE_CLASS} flex-col items-center justify-center rounded-lg border-2 p-1 transition-colors opacity-100`,
    borderClass,
    onClick ? "cursor-pointer" : "cursor-default",
  ].join(" ");

  const label = image ? imageLabel(image) : "Пустая ячейка";
  const content =
    empty || !image ? (
      <span className="text-xs text-gray-400">?</span>
    ) : (
      <img
        src={getImageSrc(image)}
        alt=""
        className="max-h-full max-w-full object-contain opacity-100"
        onError={(e) => {
          const img = e.currentTarget;
          img.style.display = "none";
        }}
      />
    );

  if (!onClick) {
    return (
      <div className={cellClass} aria-label={label}>
        {content}
      </div>
    );
  }

  return (
    <button type="button" onClick={onClick} className={cellClass} aria-label={label}>
      {content}
    </button>
  );
}

export default function Test72Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [level, setLevel] = useState<Level>(1);
  const [showTimeSec, setShowTimeSec] = useState<ShowTimeSec>(7);
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [leftOrder, setLeftOrder] = useState<number[]>([]);
  const [assignments, setAssignments] = useState<(string | null)[]>([]);
  const [bankGrid, setBankGrid] = useState<(string | null)[][]>([]);
  const [selectedBankImage, setSelectedBankImage] = useState<string | null>(null);
  const [rowStatus, setRowStatus] = useState<(boolean | null)[]>([]);
  const [setHasError, setSetHasError] = useState(false);
  const [memorizeLeftSec, setMemorizeLeftSec] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const memorizeTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;
  const settingsLocked = phase === "memorize" || phase === "match" || phase === "feedback";

  const clearTimers = useCallback(() => {
    if (memorizeTimerRef.current !== null) {
      window.clearTimeout(memorizeTimerRef.current);
      memorizeTimerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    if (countdownRef.current !== null) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  }, []);

  const resetTaskRound = useCallback(() => {
    clearTimers();
    setPhase("idle");
    setAttempt(1);
    setLeftOrder([]);
    setAssignments([]);
    setBankGrid([]);
    setSelectedBankImage(null);
    setRowStatus([]);
    setSetHasError(false);
    setMemorizeLeftSec(0);
    setReadyToProceed(false);
  }, [clearTimers]);

  useEffect(() => {
    resetTaskRound();
  }, [taskIndex, level, resetTaskRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startMemorize = useCallback(() => {
    if (!task) return;
    clearTimers();
    setAttempt(1);
    setLeftOrder(shuffle(task.baseImages.map((_, i) => i)));
    setAssignments([]);
    setBankGrid([]);
    setSelectedBankImage(null);
    setRowStatus([]);
    setSetHasError(false);
    setReadyToProceed(false);
    setMemorizeLeftSec(showTimeSec);
    setPhase("memorize");

    countdownRef.current = window.setInterval(() => {
      setMemorizeLeftSec((s) => Math.max(0, s - 1));
    }, 1000);

    memorizeTimerRef.current = window.setTimeout(() => {
      if (countdownRef.current !== null) {
        window.clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
      const order = shuffle(task.baseImages.map((_, i) => i));
      setLeftOrder(order);
      setAssignments(Array(order.length).fill(null));
      setBankGrid(buildBankGrid(task, level, order.length));
      setSelectedBankImage(null);
      setRowStatus(Array(order.length).fill(null));
      setPhase("match");
    }, showTimeSec * 1000);
  }, [clearTimers, level, showTimeSec, task]);

  const startSecondAttempt = useCallback(() => {
    if (!task) return;
    clearTimers();
    setAttempt(2);
    setSelectedBankImage(null);
    setRowStatus([]);
    setSetHasError(false);
    setMemorizeLeftSec(showTimeSec);
    setPhase("memorize");

    countdownRef.current = window.setInterval(() => {
      setMemorizeLeftSec((s) => Math.max(0, s - 1));
    }, 1000);

    memorizeTimerRef.current = window.setTimeout(() => {
      if (countdownRef.current !== null) {
        window.clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
      const order = shuffle(task.baseImages.map((_, i) => i));
      setLeftOrder(order);
      setAssignments(Array(order.length).fill(null));
      setBankGrid(buildBankGrid(task, level, order.length));
      setSelectedBankImage(null);
      setRowStatus(Array(order.length).fill(null));
      setPhase("match");
    }, showTimeSec * 1000);
  }, [clearTimers, level, showTimeSec, task]);

  const scoreResults = useCallback(
    (results: boolean[]) => {
      const ok = results.filter(Boolean).length;
      const bad = results.length - ok;
      setCorrectCount((c) => c + ok);
      setIncorrectCount((c) => c + bad);
    },
    [],
  );

  const validateAssignments = useCallback(() => {
    if (!task) return;
    const results = leftOrder.map((pairIndex, rowIndex) => {
      const expected = task.targetImages[pairIndex];
      return assignments[rowIndex] === expected;
    });

    setRowStatus(results);
    const hasErrors = results.some((ok) => !ok);
    setSetHasError(hasErrors);
    setPhase("feedback");
    setSelectedBankImage(null);

    clearTimers();
    feedbackTimerRef.current = window.setTimeout(() => {
      if (!hasErrors) {
        scoreResults(results);
        setPhase("complete");
        setReadyToProceed(true);
        return;
      }

      if (attempt === 1) {
        startSecondAttempt();
        return;
      }

      scoreResults(results);
      setPhase("complete");
      setReadyToProceed(true);
    }, FEEDBACK_MS);
  }, [assignments, attempt, clearTimers, leftOrder, scoreResults, startSecondAttempt, task]);

  useEffect(() => {
    if (phase !== "match") return;
    if (assignments.length === 0) return;
    if (!assignments.every((v) => v !== null)) return;
    validateAssignments();
  }, [assignments, phase, validateAssignments]);

  const handleBankClick = (image: string) => {
    if (phase !== "match" || readyToProceed) return;
    setSelectedBankImage((prev) => (prev === image ? null : image));
  };

  const handleSlotClick = (rowIndex: number) => {
    if (phase !== "match" || readyToProceed) return;

    const current = assignments[rowIndex];
    if (selectedBankImage) {
      setAssignments((prev) => {
        const next = [...prev];
        const existingIndex = next.findIndex((v) => v === selectedBankImage);
        if (existingIndex !== -1) next[existingIndex] = null;
        next[rowIndex] = selectedBankImage;
        return next;
      });
      setBankGrid((prev) => {
        const fromBank = prev.some((row) => row.some((cell) => cell === selectedBankImage));
        return fromBank ? clearImageFromGrid(prev, selectedBankImage) : prev;
      });
      setSelectedBankImage(null);
      return;
    }

    if (current) {
      setAssignments((prev) => {
        const next = [...prev];
        next[rowIndex] = null;
        return next;
      });
      setBankGrid((prev) => placeImageBackInGrid(prev, current));
    }
  };

  const bankColCount = level === 1 ? 1 : 2;
  const tdPad = "p-1 sm:p-1.5 align-top";

  const renderPairTable = (
    mode: "memorize" | "match" | "result",
    options?: { showFeedback?: boolean; bankLocked?: boolean },
  ) => (
    <table className="border-collapse">
      <tbody>
        {mode === "memorize"
          ? task.baseImages.map((base, index) => (
              <tr key={`mem-${index}`}>
                <td className={tdPad}>
                  <ShapeImage image={base} />
                </td>
                <td className={tdPad}>
                  <ShapeImage image={task.targetImages[index]} />
                </td>
              </tr>
            ))
          : leftOrder.map((pairIndex, rowIndex) => {
              const showResult = mode === "result" || options?.showFeedback;
              return (
                <tr key={`row-${rowIndex}`}>
                  <td className={tdPad}>
                    <ShapeImage image={task.baseImages[pairIndex]} />
                  </td>
                  <td className={tdPad}>
                    <ShapeImage
                      image={assignments[rowIndex]}
                      empty={!assignments[rowIndex]}
                      selected={Boolean(assignments[rowIndex])}
                      onClick={mode === "match" ? () => handleSlotClick(rowIndex) : undefined}
                      status={
                        showResult && rowStatus[rowIndex] !== null
                          ? rowStatus[rowIndex]
                            ? "correct"
                            : "incorrect"
                          : null
                      }
                    />
                  </td>
                  {mode === "match" &&
                    Array.from({ length: bankColCount }, (_, colIndex) => {
                      const image = bankGrid[rowIndex]?.[colIndex] ?? null;
                      return (
                        <td key={`bank-${colIndex}`} className={tdPad}>
                          {image ? (
                            <ShapeImage
                              image={image}
                              selected={selectedBankImage === image}
                              onClick={
                                options?.bankLocked
                                  ? undefined
                                  : () => handleBankClick(image)
                              }
                            />
                          ) : (
                            <div className={CELL_SIZE_CLASS} aria-hidden />
                          )}
                        </td>
                      );
                    })}
                </tr>
              );
            })}
      </tbody>
    </table>
  );

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    setTaskIndex(next);
  };

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setTaskIndex((i) => i + 1);
  };

  const finishTest = () => {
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

  const gameAreaClass =
    "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4";

  const tableWrapperClass = [
    "rounded-lg",
    phase === "feedback" && setHasError ? "border-4 border-red-500 bg-red-50 p-1 sm:p-1.5" : "",
    phase === "feedback" && !setHasError && rowStatus.every(Boolean)
      ? "border-4 border-green-500 bg-green-50 p-1 sm:p-1.5"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pb-2 pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as Level)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
              disabled={settingsLocked}
            >
              <option value={1}>Уровень 1</option>
              <option value={2}>Уровень 2</option>
            </select>
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
              disabled={settingsLocked}
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {tasks.length}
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
              disabled={settingsLocked}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.875rem,2.4vw,1.75rem)] font-medium leading-tight text-slate-900">
            Запомните
          </div>
        </div>

        <div className={gameAreaClass}>
          {phase === "idle" && (
            <div className="flex shrink-0 flex-col items-center gap-3 py-3 sm:gap-4 sm:py-4">
              <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-700 sm:text-base">
                <span className="font-medium">Время показа:</span>
                {SHOW_TIME_OPTIONS.map((sec) => (
                  <label key={sec} className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="showTime"
                      value={sec}
                      checked={showTimeSec === sec}
                      onChange={() => setShowTimeSec(sec)}
                    />
                    <span>{sec} сек</span>
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={startMemorize}
                className="rounded-full border-0 bg-green-500 px-8 py-3 text-lg font-semibold text-white transition-[filter] hover:bg-green-600 hover:brightness-95 active:brightness-90"
              >
                Начать
              </button>
            </div>
          )}

          {phase === "complete" && readyToProceed && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-4 overflow-y-auto p-2 sm:gap-6 sm:p-3">
              <div className="rounded-lg">{renderPairTable("result")}</div>

              <div className="mt-auto flex w-full shrink-0 justify-center pt-2">
                {!isLastTask ? (
                  <button
                    type="button"
                    onClick={handleNextTask}
                    className="rounded-full border-0 bg-emerald-500 px-8 py-2.5 text-lg font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
                  >
                    Дальше &gt;
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finishTest}
                    className="rounded-full border-0 bg-emerald-500 px-8 py-2.5 text-lg font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
                  >
                    Завершить
                  </button>
                )}
              </div>
            </div>
          )}

          {phase === "memorize" && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-2 overflow-y-auto p-2 sm:gap-3 sm:p-3">
              <p className="w-full shrink-0 text-center text-sm font-medium text-slate-600 sm:text-base">
                Запоминайте пары фигур ({memorizeLeftSec} сек)
                {attempt === 2 ? " — вторая попытка" : ""}
              </p>
              {renderPairTable("memorize")}
            </div>
          )}

          {(phase === "match" || phase === "feedback") && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-2 overflow-y-auto p-2 sm:gap-3 sm:p-3">
              <div className={tableWrapperClass}>
                {renderPairTable("match", {
                  showFeedback: phase === "feedback",
                  bankLocked: phase === "feedback",
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
