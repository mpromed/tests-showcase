"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  buildGameGrid,
  countTargetCells,
  getImageSrc,
  imageLabel,
  isCorrectImage,
  tasks,
  type Task,
} from "./tasks-data";

type Level = 1 | 2;
type CellStatus = "correct" | "incorrect";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function GridImage({
  image,
  status,
  disabled,
  onClick,
}: {
  image: string;
  status?: CellStatus | null;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const borderClass =
    status === "correct"
      ? "border-green-500 bg-green-50"
      : status === "incorrect"
        ? "border-red-500 bg-red-50"
        : "border-gray-300 bg-white hover:border-indigo-400";

  const className = [
    "box-border flex h-full w-full min-h-0 min-w-0 items-center justify-center rounded border border-solid p-0.5 transition-colors sm:border-2",
    borderClass,
    onClick && !disabled ? "cursor-pointer" : "cursor-default",
    disabled && !status ? "opacity-60" : "",
  ].join(" ");

  const content = (
    <img
      src={getImageSrc(image)}
      alt=""
      draggable={false}
      className="pointer-events-none max-h-full max-w-full object-contain select-none"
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

function TargetIcon({ image }: { image: string }) {
  return (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-gray-300 bg-white p-0.5 sm:h-8 sm:w-8">
      <img
        src={getImageSrc(image)}
        alt=""
        draggable={false}
        className="max-h-full max-w-full object-contain select-none"
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />
    </span>
  );
}

export default function Test82Main({ config, onComplete }: TestComponentProps) {
  const [level, setLevel] = useState<Level>(1);
  const [taskIndex, setTaskIndex] = useState(0);
  const [grid, setGrid] = useState<string[]>([]);
  const [cellStatus, setCellStatus] = useState<Record<number, CellStatus>>({});
  const [foundCount, setFoundCount] = useState(0);
  const [roundLocked, setRoundLocked] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const targetCellCount = useMemo(() => {
    if (!task || grid.length === 0) return 0;
    return countTargetCells(grid, task);
  }, [grid, task]);

  const resetRound = useCallback((forTask: Task | undefined = task) => {
    if (!forTask) return;
    setGrid(buildGameGrid(forTask));
    setCellStatus({});
    setFoundCount(0);
    setRoundLocked(false);
    setReadyToProceed(false);
  }, [task]);

  useEffect(() => {
    resetRound();
  }, [taskIndex, level, resetRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const handleCellClick = (cellIndex: number) => {
    if (!task || roundLocked || readyToProceed) return;
    if (cellStatus[cellIndex]) return;

    const image = grid[cellIndex];
    const isTarget = isCorrectImage(task, image);

    if (isTarget) {
      setCellStatus((prev) => ({ ...prev, [cellIndex]: "correct" }));
      setCorrectCount((c) => c + 1);
      setFoundCount((prev) => {
        const next = prev + 1;
        if (next >= targetCellCount) {
          setRoundLocked(true);
          setReadyToProceed(true);
        }
        return next;
      });
      return;
    }

    setCellStatus((prev) => ({ ...prev, [cellIndex]: "incorrect" }));
    setIncorrectCount((c) => c + 1);
  };

  const handleLevelChange = (next: Level) => {
    setLevel(next);
    setTaskIndex(0);
    const firstTask = tasks[0];
    if (firstTask) resetRound(firstTask);
  };

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    setTaskIndex(next);
  };

  const handleNextTask = () => {
    if (taskIndex >= tasks.length - 1) return;
    setTaskIndex((i) => i + 1);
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

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-100 px-2 py-2 sm:px-3 sm:py-3">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={String(level)}
              onChange={(e) => handleLevelChange(Number(e.target.value) as Level)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
              disabled={roundLocked || readyToProceed}
            >
              <option value="1">Уровень 1</option>
              <option value="2">Уровень 2</option>
            </select>
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
              disabled={roundLocked || readyToProceed}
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
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-center gap-1.5 px-1 sm:mb-2 sm:gap-2">
          <span className="text-[clamp(0.9rem,2.2vw,1.35rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </span>
          {task.correctImages.map((image) => (
            <TargetIcon key={image} image={image} />
          ))}
          {!readyToProceed && targetCellCount > 0 ? (
            <span className="w-full text-center text-[10px] font-medium text-slate-500 sm:w-auto sm:text-xs">
              Найдено: {foundCount} из {targetCellCount}
            </span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-1.5 shadow sm:p-2">
          <div className="flex min-h-0 flex-1 [container-type:size] items-center justify-center overflow-hidden">
            <div className="grid aspect-square w-[min(100cqw,100cqh)] max-h-full max-w-full grid-cols-10 grid-rows-10 gap-[2px] sm:gap-1">
              {grid.map((image, index) => (
                <GridImage
                  key={`${level}-${task.id}-${index}`}
                  image={image}
                  status={cellStatus[index] ?? null}
                  disabled={roundLocked || Boolean(cellStatus[index])}
                  onClick={() => handleCellClick(index)}
                />
              ))}
            </div>
          </div>

          {readyToProceed ? (
            <div className="flex shrink-0 justify-center py-1.5 sm:py-2">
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
    </div>
  );
}
