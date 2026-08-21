"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  FIGURE_COUNT_OPTIONS,
  getImageSrc,
  imageLabel,
  tasks,
  type Task,
} from "./tasks-data";

type Phase = "idle" | "memorize" | "match" | "feedback" | "complete";
type ShowTimeSec = 5 | 7 | 10;
type Level = 1 | 2;
type FigureCount = (typeof FIGURE_COUNT_OPTIONS)[number];

const SHOW_TIME_OPTIONS: ShowTimeSec[] = [5, 7, 10];
const FEEDBACK_MS = 1200;
const MIN_ROUND_SIZE = 3;
const CELL_SIZE_CLASS = "h-[clamp(4rem,12vw,6rem)] w-[clamp(4rem,12vw,6rem)]";
const DRAG_MIME = "application/x-test73-image";

type DragPayload = {
  image: string;
  source: "bank" | "slot";
  slotIndex?: number;
};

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

function getRoundImages(task: Task, startIndex: number, count: number) {
  return task.images.slice(startIndex, startIndex + count);
}

function hasNextRound(task: Task, startIndex: number, count: number) {
  return task.images.length - (startIndex + count) >= MIN_ROUND_SIZE;
}

function buildBank(sequence: string[], allImages: string[], level: Level) {
  if (level === 1) return shuffle([...sequence]);

  const extras = shuffle(allImages.filter((img) => !sequence.includes(img))).slice(0, 2);
  return shuffle([...sequence, ...extras]);
}

function ShapeImage({
  image,
  selected,
  onClick,
  empty,
  status,
  draggable,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  dragOver,
}: {
  image?: string | null;
  selected?: boolean;
  onClick?: () => void;
  empty?: boolean;
  status?: "correct" | "incorrect" | null;
  draggable?: boolean;
  onDragStart?: (event: DragEvent) => void;
  onDragEnd?: () => void;
  onDragOver?: (event: DragEvent) => void;
  onDrop?: (event: DragEvent) => void;
  dragOver?: boolean;
}) {
  const borderClass =
    status === "correct"
      ? "border-green-500 bg-green-50"
      : status === "incorrect"
        ? "border-red-500 bg-red-50"
        : dragOver
          ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-300"
          : selected
            ? "border-indigo-500 bg-indigo-50"
            : empty
              ? "border-dashed border-gray-400 bg-gray-50"
              : "border-gray-300 bg-white hover:border-indigo-400";

  const interactive = Boolean(onClick || onDragOver || onDrop);
  const cursorClass =
    draggable && image
      ? "cursor-grab active:cursor-grabbing"
      : interactive
        ? "cursor-pointer"
        : "cursor-default";

  const className = [
    `box-border flex ${CELL_SIZE_CLASS} items-center justify-center rounded-lg border-2 border-solid p-1.5 transition-colors opacity-100`,
    borderClass,
    cursorClass,
  ].join(" ");

  const label = image ? imageLabel(image) : "Пустая ячейка";
  const content =
    empty || !image ? (
      <span className="text-xs text-gray-400">?</span>
    ) : (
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

  const dragProps = {
    draggable: Boolean(draggable && image),
    onDragStart,
    onDragEnd,
    onDragOver,
    onDrop,
  };

  if (!onClick) {
    return (
      <div className={className} aria-label={label} {...dragProps}>
        {content}
      </div>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className} aria-label={label} {...dragProps}>
      {content}
    </button>
  );
}

export default function Test73Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [level, setLevel] = useState<Level>(1);
  const [figureCount, setFigureCount] = useState<FigureCount>(5);
  const [showTimeSec, setShowTimeSec] = useState<ShowTimeSec>(7);
  const [activeLevel, setActiveLevel] = useState<Level>(1);
  const [activeFigureCount, setActiveFigureCount] = useState<FigureCount>(5);
  const [activeShowTimeSec, setActiveShowTimeSec] = useState<ShowTimeSec>(7);
  const [roundStartIndex, setRoundStartIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [sequence, setSequence] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<(string | null)[]>([]);
  const [bank, setBank] = useState<string[]>([]);
  const [selectedBankImage, setSelectedBankImage] = useState<string | null>(null);
  const [dragOverSlotIndex, setDragOverSlotIndex] = useState<number | null>(null);
  const [slotStatus, setSlotStatus] = useState<(boolean | null)[]>([]);
  const [sequenceHasError, setSequenceHasError] = useState(false);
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

  const resetTask = useCallback(() => {
    clearTimers();
    setRoundStartIndex(0);
    setPhase("idle");
    setAttempt(1);
    setSequence([]);
    setAssignments([]);
    setBank([]);
    setSelectedBankImage(null);
    setDragOverSlotIndex(null);
    setSlotStatus([]);
    setSequenceHasError(false);
    setMemorizeLeftSec(0);
    setReadyToProceed(false);
  }, [clearTimers]);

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

  const startMatchPhase = useCallback(
    (roundSequence: string[]) => {
      if (!task) return;
      setSequence(roundSequence);
      setAssignments(Array(roundSequence.length).fill(null));
      setBank(buildBank(roundSequence, task.images, activeLevel));
      setSelectedBankImage(null);
      setDragOverSlotIndex(null);
      setSlotStatus(Array(roundSequence.length).fill(null));
      setSequenceHasError(false);
      setPhase("match");
    },
    [activeLevel, task],
  );

  const startMemorizeRound = useCallback(
    (nextAttempt: 1 | 2, roundSequence: string[]) => {
      clearTimers();
      setAttempt(nextAttempt);
      setSequence(roundSequence);
      setAssignments([]);
      setBank([]);
      setSelectedBankImage(null);
      setDragOverSlotIndex(null);
      setSlotStatus([]);
      setSequenceHasError(false);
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
        startMatchPhase(roundSequence);
      }, activeShowTimeSec * 1000);
    },
    [activeShowTimeSec, clearTimers, startMatchPhase],
  );

  const handleStart = () => {
    if (!task) return;

    const roundSequence = getRoundImages(task, roundStartIndex, figureCount);
    if (roundSequence.length < MIN_ROUND_SIZE) {
      setPhase("complete");
      setReadyToProceed(true);
      return;
    }

    setActiveLevel(level);
    setActiveFigureCount(figureCount);
    setActiveShowTimeSec(showTimeSec);
    startMemorizeRound(1, roundSequence);
  };

  const scoreResults = useCallback((results: boolean[]) => {
    const ok = results.filter(Boolean).length;
    const bad = results.length - ok;
    setCorrectCount((c) => c + ok);
    setIncorrectCount((c) => c + bad);
  }, []);

  const completeRound = useCallback((results: boolean[]) => {
    setSlotStatus(results);
    setPhase("complete");
    setReadyToProceed(true);
    setSelectedBankImage(null);
    setDragOverSlotIndex(null);
  }, []);

  const validateAssignments = useCallback(() => {
    if (sequence.length === 0) return;

    const results = sequence.map((img, index) => assignments[index] === img);
    setSlotStatus(results);
    const hasErrors = results.some((ok) => !ok);
    setSequenceHasError(hasErrors);
    setPhase("feedback");
    setSelectedBankImage(null);
    setDragOverSlotIndex(null);

    clearTimers();
    feedbackTimerRef.current = window.setTimeout(() => {
      if (!hasErrors) {
        scoreResults(results);
        completeRound(results);
        return;
      }

      if (attempt === 1) {
        startMemorizeRound(2, sequence);
        return;
      }

      scoreResults(results);
      completeRound(results);
    }, FEEDBACK_MS);
  }, [
    assignments,
    attempt,
    clearTimers,
    completeRound,
    scoreResults,
    sequence,
    startMemorizeRound,
  ]);

  useEffect(() => {
    if (phase !== "match") return;
    if (assignments.length === 0) return;
    if (!assignments.every((v) => v !== null)) return;
    const t = window.setTimeout(validateAssignments, 0);
    return () => window.clearTimeout(t);
  }, [assignments, phase, validateAssignments]);

  const assignImageToSlot = useCallback((image: string, slotIndex: number) => {
    setAssignments((prev) => {
      const next = [...prev];
      const existingIndex = next.findIndex((v) => v === image);
      if (existingIndex !== -1) next[existingIndex] = null;
      next[slotIndex] = image;
      return next;
    });
    setSelectedBankImage(null);
    setDragOverSlotIndex(null);
  }, []);

  const handleBankClick = (image: string) => {
    if (phase !== "match") return;
    setSelectedBankImage((prev) => (prev === image ? null : image));
  };

  const handleSlotClick = (slotIndex: number) => {
    if (phase !== "match") return;

    const current = assignments[slotIndex];
    if (selectedBankImage) {
      assignImageToSlot(selectedBankImage, slotIndex);
      return;
    }

    if (current) {
      setAssignments((prev) => {
        const next = [...prev];
        next[slotIndex] = null;
        return next;
      });
    }
  };

  const handleBankDragStart = (image: string, event: DragEvent) => {
    if (phase !== "match") {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { image, source: "bank" };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setSelectedBankImage(null);
  };

  const handleSlotDragStart = (slotIndex: number, event: DragEvent) => {
    if (phase !== "match") {
      event.preventDefault();
      return;
    }
    const image = assignments[slotIndex];
    if (!image) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { image, source: "slot", slotIndex };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setSelectedBankImage(null);
  };

  const handleDragEnd = () => {
    setDragOverSlotIndex(null);
  };

  const handleSlotDragOver = (slotIndex: number, event: DragEvent) => {
    if (phase !== "match") return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOverSlotIndex(slotIndex);
  };

  const handleDropOnSlot = (slotIndex: number, event: DragEvent) => {
    event.preventDefault();
    setDragOverSlotIndex(null);
    if (phase !== "match") return;

    const raw = event.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;

    try {
      const payload = JSON.parse(raw) as DragPayload;
      assignImageToSlot(payload.image, slotIndex);
    } catch {
      // ignore invalid payload
    }
  };

  const availableBank = useMemo(() => {
    const placed = new Set(assignments.filter(Boolean) as string[]);
    return bank.filter((img) => !placed.has(img));
  }, [assignments, bank]);

  const hasMoreRounds = useMemo(() => {
    if (!task) return false;
    return hasNextRound(task, roundStartIndex, activeFigureCount);
  }, [activeFigureCount, roundStartIndex, task]);

  const handleNextRound = () => {
    if (!task || !readyToProceed) return;

    if (hasMoreRounds) {
      setFigureCount(activeFigureCount);
      setShowTimeSec(activeShowTimeSec);
      setRoundStartIndex((i) => i + activeFigureCount);
      setPhase("idle");
      setReadyToProceed(false);
      return;
    }

    if (!isLastTask) {
      resetTask();
      setTaskIndex((i) => i + 1);
      return;
    }

    finishTest();
  };

  const handleLevelChange = (next: Level) => {
    resetTask();
    setLevel(next);
    setActiveLevel(next);
  };

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    if (next === taskIndex) {
      resetTask();
      return;
    }
    resetTask();
    setTaskIndex(next);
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

  const sequenceWrapperClass = [
    "rounded-xl border-2 border-solid border-gray-300 bg-white p-2 sm:p-3",
    phase === "feedback" && sequenceHasError ? "!border-red-500 bg-red-50" : "",
    phase === "feedback" && !sequenceHasError && slotStatus.every(Boolean)
      ? "!border-green-500 bg-green-50"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const renderSlots = (mode: "match" | "feedback" | "result") => (
    <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
      {sequence.map((_, slotIndex) => {
        const isMatch = mode === "match";
        return (
          <ShapeImage
            key={`slot-${slotIndex}`}
            image={assignments[slotIndex]}
            empty={!assignments[slotIndex]}
            selected={isMatch && Boolean(assignments[slotIndex])}
            dragOver={isMatch && dragOverSlotIndex === slotIndex}
            draggable={isMatch && Boolean(assignments[slotIndex])}
            onClick={isMatch ? () => handleSlotClick(slotIndex) : undefined}
            onDragStart={
              isMatch ? (event) => handleSlotDragStart(slotIndex, event) : undefined
            }
            onDragEnd={isMatch ? handleDragEnd : undefined}
            onDragOver={isMatch ? (event) => handleSlotDragOver(slotIndex, event) : undefined}
            onDrop={isMatch ? (event) => handleDropOnSlot(slotIndex, event) : undefined}
            status={
              (mode === "feedback" || mode === "result") && slotStatus[slotIndex] !== null
                ? slotStatus[slotIndex]
                  ? "correct"
                  : "incorrect"
                : null
            }
          />
        );
      })}
    </div>
  );

  const nextButtonLabel = hasMoreRounds || !isLastTask ? "Дальше >" : "Завершить";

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
              value={String(level)}
              onChange={(e) => handleLevelChange(Number(e.target.value) as Level)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
            >
              <option value="1">Уровень 1</option>
              <option value="2">Уровень 2</option>
            </select>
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
            Запомните фигуры и расположите их в том же порядке
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          {phase === "idle" && renderSettingsPanel()}

          {phase === "memorize" && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-3 overflow-y-auto p-2 pt-3 sm:gap-4 sm:pt-4">
              <p className="w-full shrink-0 text-center text-sm font-medium text-slate-600 sm:text-base">
                Запоминайте порядок фигур ({memorizeLeftSec} сек)
                {attempt === 2 ? " — вторая попытка" : ""}
              </p>
              <div className="flex w-full flex-wrap justify-center gap-2 sm:gap-3">
                {sequence.map((image) => (
                  <ShapeImage key={image} image={image} />
                ))}
              </div>
            </div>
          )}

          {(phase === "match" || phase === "feedback") && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-2 overflow-y-auto p-2 pt-2 sm:gap-2 sm:p-3">
              <div className="flex w-full shrink-0 flex-wrap justify-center gap-2">
                {availableBank.map((image) => (
                  <ShapeImage
                    key={image}
                    image={image}
                    selected={selectedBankImage === image}
                    draggable={phase === "match"}
                    onDragStart={
                      phase === "match" ? (event) => handleBankDragStart(image, event) : undefined
                    }
                    onDragEnd={phase === "match" ? handleDragEnd : undefined}
                    onClick={phase === "match" ? () => handleBankClick(image) : undefined}
                  />
                ))}
              </div>

              <div className={sequenceWrapperClass}>
                {renderSlots(phase === "feedback" ? "feedback" : "match")}
              </div>
            </div>
          )}

          {phase === "complete" && readyToProceed && (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-2 sm:gap-6">
              <div className="w-full max-w-full rounded-xl border-2 border-solid border-gray-300 bg-white p-2 sm:p-3">
                {renderSlots("result")}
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
