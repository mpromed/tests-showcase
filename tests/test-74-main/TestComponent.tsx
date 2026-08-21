"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  FIGURE_COUNT_OPTIONS,
  getImageSrc,
  imageLabel,
  tasks,
  type Task,
} from "./tasks-data";

type Phase = "idle" | "memorize" | "find" | "complete";
type ShowTimeSec = 5 | 7 | 10;
type FigureCount = (typeof FIGURE_COUNT_OPTIONS)[number];
type ClickStatus = "correct" | "incorrect";

const SHOW_TIME_OPTIONS: ShowTimeSec[] = [5, 7, 10];
const MIN_ROUND_SIZE = 3;
const DEFAULT_FIGURE_COUNT: FigureCount = 4;
const DEFAULT_SHOW_TIME_SEC: ShowTimeSec = 7;
const FIND_GRID_COLS = 5;
const FIND_GRID_ROWS = 3;
const FIND_GRID_SIZE = FIND_GRID_COLS * FIND_GRID_ROWS;
const MEMORIZE_CELL_SIZE_CLASS = "h-[clamp(3.5rem,11vw,5.5rem)] w-[clamp(3.5rem,11vw,5.5rem)]";
const FIND_GRID_CLASS = "mx-auto grid w-full max-w-3xl grid-cols-5 grid-rows-3 gap-1.5 sm:gap-2";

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

function pickRandomRoundImages(pool: string[], count: number) {
  const shuffled = shuffle(pool);
  return {
    targets: shuffled.slice(0, count),
    remaining: shuffled.slice(count),
  };
}

function hasNextRound(remainingPool: string[]) {
  return remainingPool.length >= MIN_ROUND_SIZE;
}

function maxAllowedErrors(figureCount: number) {
  return figureCount <= 4 ? 1 : 2;
}

function ShapeImage({
  image,
  onClick,
  status,
  disabled,
  gridCell,
}: {
  image: string;
  onClick?: () => void;
  status?: ClickStatus | null;
  disabled?: boolean;
  gridCell?: boolean;
}) {
  const borderClass =
    status === "correct"
      ? "border-green-500 bg-green-50"
      : status === "incorrect"
        ? "border-red-500 bg-red-50"
        : "border-gray-300 bg-white hover:border-indigo-400";

  const sizeClass = gridCell
    ? "aspect-square w-full min-h-0"
    : MEMORIZE_CELL_SIZE_CLASS;

  const className = [
    `box-border flex ${sizeClass} items-center justify-center rounded-lg border-2 border-solid p-1 transition-colors opacity-100 sm:p-1.5`,
    borderClass,
    onClick && !disabled ? "cursor-pointer" : "cursor-default",
    disabled && !status ? "opacity-60" : "",
  ].join(" ");

  const content = (
    <img
      src={getImageSrc(image)}
      alt=""
      draggable={false}
      className="pointer-events-none max-h-full max-w-full object-contain opacity-100 select-none"
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );

  if (!onClick || disabled) {
    return (
      <div className={className} aria-label={imageLabel(image)}>
        {content}
      </div>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className} aria-label={imageLabel(image)}>
      {content}
    </button>
  );
}

export default function Test74Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [figureCount, setFigureCount] = useState<FigureCount>(DEFAULT_FIGURE_COUNT);
  const [showTimeSec, setShowTimeSec] = useState<ShowTimeSec>(DEFAULT_SHOW_TIME_SEC);
  const [activeFigureCount, setActiveFigureCount] = useState<FigureCount>(DEFAULT_FIGURE_COUNT);
  const [activeShowTimeSec, setActiveShowTimeSec] = useState<ShowTimeSec>(DEFAULT_SHOW_TIME_SEC);
  const [remainingPool, setRemainingPool] = useState<string[]>([]);
  const [roundKey, setRoundKey] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [targets, setTargets] = useState<string[]>([]);
  const [findGrid, setFindGrid] = useState<string[]>([]);
  const [clickStatus, setClickStatus] = useState<Record<string, ClickStatus>>({});
  const [foundCount, setFoundCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [roundSuccess, setRoundSuccess] = useState(false);
  const [findLocked, setFindLocked] = useState(false);
  const [memorizeLeftSec, setMemorizeLeftSec] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const memorizeTimerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const clearTimers = useCallback(() => {
    if (memorizeTimerRef.current !== null) {
      window.clearTimeout(memorizeTimerRef.current);
      memorizeTimerRef.current = null;
    }
    if (countdownRef.current !== null) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  }, []);

  const resetRoundState = useCallback(() => {
    setTargets([]);
    setFindGrid([]);
    setClickStatus({});
    setFoundCount(0);
    setErrorCount(0);
    setRoundSuccess(false);
    setFindLocked(false);
    setMemorizeLeftSec(0);
    setReadyToProceed(false);
  }, []);

  const resetTask = useCallback(() => {
    clearTimers();
    if (task) {
      setRemainingPool([...task.images]);
    } else {
      setRemainingPool([]);
    }
    setRoundKey(0);
    setFigureCount(DEFAULT_FIGURE_COUNT);
    setShowTimeSec(DEFAULT_SHOW_TIME_SEC);
    setActiveFigureCount(DEFAULT_FIGURE_COUNT);
    setActiveShowTimeSec(DEFAULT_SHOW_TIME_SEC);
    setPhase("idle");
    resetRoundState();
  }, [clearTimers, resetRoundState, task]);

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

  const startFindPhase = useCallback((roundTargets: string[], currentTask: Task) => {
    setTargets(roundTargets);
    setFindGrid(shuffle([...currentTask.images]).slice(0, FIND_GRID_SIZE));
    setClickStatus({});
    setFoundCount(0);
    setErrorCount(0);
    setRoundSuccess(false);
    setFindLocked(false);
    setPhase("find");
  }, []);

  const finishRound = useCallback(
    (success: boolean, roundTargets: string[]) => {
      setFindLocked(true);
      setRoundSuccess(success);

      if (!success) {
        setClickStatus((prev) => {
          const next = { ...prev };
          for (const img of roundTargets) {
            if (!next[img]) next[img] = "correct";
          }
          return next;
        });
      }

      setPhase("complete");
      setReadyToProceed(true);
    },
    [],
  );

  const startMemorizeRound = useCallback(
    (roundTargets: string[]) => {
      if (!task) return;
      clearTimers();
      const displayTargets = shuffle(roundTargets);
      setTargets(displayTargets);
      setFindGrid([]);
      setClickStatus({});
      setFoundCount(0);
      setErrorCount(0);
      setRoundSuccess(false);
      setFindLocked(false);
      setMemorizeLeftSec(activeShowTimeSec);
      setReadyToProceed(false);
      setPhase("memorize");

      countdownRef.current = window.setInterval(() => {
        setMemorizeLeftSec((s) => Math.max(0, s - 1));
      }, 1000);

      memorizeTimerRef.current = window.setTimeout(() => {
        if (countdownRef.current !== null) {
          window.clearInterval(countdownRef.current);
          countdownRef.current = null;
        }
        startFindPhase(roundTargets, task);
      }, activeShowTimeSec * 1000);
    },
    [activeShowTimeSec, clearTimers, startFindPhase, task],
  );

  const handleStart = () => {
    if (!task) return;

    const pool = remainingPool.length > 0 ? remainingPool : [...task.images];
    const { targets: roundTargets, remaining } = pickRandomRoundImages(pool, figureCount);
    if (roundTargets.length < MIN_ROUND_SIZE) {
      setPhase("complete");
      setReadyToProceed(true);
      return;
    }

    setRemainingPool(remaining);
    setRoundKey((k) => k + 1);
    setActiveFigureCount(figureCount);
    setActiveShowTimeSec(showTimeSec);
    startMemorizeRound(roundTargets);
  };

  const handleFigureClick = (image: string) => {
    if (phase !== "find" || findLocked || !task) return;
    if (clickStatus[image]) return;

    const isTarget = targets.includes(image);

    if (isTarget) {
      setClickStatus((prev) => ({ ...prev, [image]: "correct" }));
      setCorrectCount((c) => c + 1);
      setFoundCount((prev) => {
        const nextFound = prev + 1;
        if (nextFound >= targets.length) {
          finishRound(true, targets);
        }
        return nextFound;
      });
      return;
    }

    setClickStatus((prev) => ({ ...prev, [image]: "incorrect" }));
    setIncorrectCount((c) => c + 1);
    setErrorCount((prev) => {
      const nextErrors = prev + 1;
      if (nextErrors > maxAllowedErrors(activeFigureCount)) {
        finishRound(false, targets);
      }
      return nextErrors;
    });
  };

  const hasMoreRounds = useMemo(() => hasNextRound(remainingPool), [remainingPool]);

  const handleNextRound = () => {
    if (!task || !readyToProceed) return;

    if (hasMoreRounds) {
      resetRoundState();
      setFigureCount(DEFAULT_FIGURE_COUNT);
      setShowTimeSec(DEFAULT_SHOW_TIME_SEC);
      setActiveFigureCount(DEFAULT_FIGURE_COUNT);
      setActiveShowTimeSec(DEFAULT_SHOW_TIME_SEC);
      setPhase("idle");
      return;
    }

    if (!isLastTask) {
      resetTask();
      setTaskIndex((i) => i + 1);
      return;
    }

    finishTest();
  };

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    if (next === taskIndex) {
      resetTask();
      return;
    }
    setTaskIndex(next);
    clearTimers();
    setRoundKey(0);
    setFigureCount(DEFAULT_FIGURE_COUNT);
    setShowTimeSec(DEFAULT_SHOW_TIME_SEC);
    setActiveFigureCount(DEFAULT_FIGURE_COUNT);
    setActiveShowTimeSec(DEFAULT_SHOW_TIME_SEC);
    setPhase("idle");
    resetRoundState();
    const nextTask = tasks[next];
    if (nextTask) {
      setRemainingPool([...nextTask.images]);
    }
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

  const renderChoiceGrid = (mode: "find" | "result") => (
    <div className={FIND_GRID_CLASS}>
      {findGrid.map((image, index) => (
        <ShapeImage
          key={`${mode}-${index}`}
          image={image}
          gridCell
          status={clickStatus[image] ?? null}
          disabled={mode === "find" && (findLocked || Boolean(clickStatus[image]))}
          onClick={mode === "find" ? () => handleFigureClick(image) : undefined}
        />
      ))}
    </div>
  );

  if (!task) return null;

  const nextButtonLabel = hasMoreRounds || !isLastTask ? "Дальше >" : "Завершить";
  const errorsLeft = Math.max(0, maxAllowedErrors(activeFigureCount) - errorCount);

  const renderSettingsPanel = () => (
    <div className="flex shrink-0 flex-col items-center gap-3 py-3 sm:gap-4 sm:py-4">
      <div className="flex flex-col items-center gap-2 text-sm text-slate-700 sm:gap-3 sm:text-base">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="font-medium">Количество фигур:</span>
          <select
            value={figureCount}
            onChange={(e) => setFigureCount(Number(e.target.value) as FigureCount)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900"
            aria-label="Количество фигур"
          >
            {FIGURE_COUNT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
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
      </div>

      <button
        type="button"
        onClick={handleStart}
        className="rounded-full border-0 bg-green-500 px-8 py-3 text-lg font-semibold text-white transition-[filter] hover:bg-green-600 hover:brightness-95 active:brightness-90"
      >
        Начать
      </button>
    </div>
  );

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
              value={taskIndex}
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
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.8rem,2.2vw,1.5rem)] font-medium leading-tight text-slate-900">
            Запомните фигуры
          </div>
        </div>

        <div
          key={`${task.id}-${roundKey}`}
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4"
        >
          {phase === "idle" && renderSettingsPanel()}

          {phase === "memorize" && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-3 overflow-y-auto p-2 pt-3 sm:gap-4 sm:pt-4">
              <p className="w-full shrink-0 text-center text-sm font-medium text-slate-600 sm:text-base">
                Запоминайте фигуры ({memorizeLeftSec} сек)
              </p>
              <div className="flex w-full flex-wrap justify-center gap-2 sm:gap-3">
                {targets.map((image) => (
                  <ShapeImage key={image} image={image} />
                ))}
              </div>
            </div>
          )}

          {phase === "find" && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-2 overflow-y-auto p-2 pt-2 sm:gap-3 sm:p-3">
              <p className="w-full shrink-0 text-center text-sm font-medium text-slate-700 sm:text-base">
                Найдите фигуры
                {!findLocked && (
                  <span className="mt-1 block text-xs text-slate-500 sm:text-sm">
                    Найдено: {foundCount} из {targets.length}
                    {errorsLeft > 0 ? ` · Допустимо ошибок: ${errorsLeft}` : ""}
                  </span>
                )}
              </p>
              <div className="flex w-full justify-center px-1">
                {renderChoiceGrid("find")}
              </div>
            </div>
          )}

          {phase === "complete" && readyToProceed && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-2 sm:gap-6">
              <p
                className={[
                  "text-center text-sm font-semibold sm:text-base",
                  roundSuccess ? "text-green-600" : "text-red-600",
                ].join(" ")}
              >
                {roundSuccess ? "Верно!" : "Слишком много ошибок"}
              </p>
              <div className="w-full max-w-full rounded-xl border-2 border-solid border-gray-300 bg-white p-2 sm:p-3">
                {renderChoiceGrid("result")}
              </div>
              <button
                type="button"
                onClick={handleNextRound}
                className="rounded-full border-0 bg-emerald-500 px-8 py-2.5 text-lg font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
              >
                {nextButtonLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
