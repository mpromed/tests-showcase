"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  getCorrectEnding,
  shuffle,
  splitPhraseTemplate,
  tasks,
  type PhraseItem,
} from "./tasks-data";

const INSTRUCTION = "Допишите подходящее окончание";
const FEEDBACK_MS = 700;

const CELL =
  "flex h-[clamp(1.75rem,4.5vw,2.25rem)] w-[clamp(1.75rem,4.5vw,2.25rem)] shrink-0 items-center justify-center rounded-lg border-2 border-solid text-[clamp(0.8rem,2vw,1rem)] font-semibold";

const ENDING_SLOT =
  "inline-flex h-[clamp(1.75rem,4.5vw,2.25rem)] min-w-[clamp(3.25rem,8vw,4.5rem)] shrink-0 items-center justify-start rounded-lg border-2 border-solid px-1.5 text-left text-[clamp(0.8rem,2vw,1rem)] font-semibold tracking-wide";

const ENDING_LENGTH = 2;
const DRAG_MIME = "application/x-test79-letter";

type DragPayload = {
  bankIndex: number;
};

type PhraseUiState = {
  item: PhraseItem;
  before: string;
  after: string;
  ending: string;
  status: "idle" | "correct" | "error";
};

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function createPhraseState(item: PhraseItem): PhraseUiState {
  const { before, after } = splitPhraseTemplate(item.phrase);
  return {
    item,
    before,
    after,
    ending: "",
    status: "idle",
  };
}

function createTaskPhraseStates(phrases: PhraseItem[]): PhraseUiState[] {
  return shuffle(phrases).map(createPhraseState);
}

export default function Test79Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [phraseStates, setPhraseStates] = useState<PhraseUiState[]>(() =>
    createTaskPhraseStates(tasks[0]?.phrases ?? []),
  );
  const [selectedBankIndex, setSelectedBankIndex] = useState<number | null>(null);
  const [dragBankIndex, setDragBankIndex] = useState<number | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const resetTimersRef = useRef<number[]>([]);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const bankLetters = useMemo(
    () => (task ? Array.from(task.letters) : []),
    [task],
  );

  const bankColumns = useMemo(() => {
    const mid = Math.ceil(bankLetters.length / 2);
    return [bankLetters.slice(0, mid), bankLetters.slice(mid)];
  }, [bankLetters]);

  const clearResetTimers = useCallback(() => {
    for (const timerId of resetTimersRef.current) window.clearTimeout(timerId);
    resetTimersRef.current = [];
  }, []);

  const resetTask = useCallback(
    (phrases: PhraseItem[]) => {
      clearResetTimers();
      setPhraseStates(createTaskPhraseStates(phrases));
      setSelectedBankIndex(null);
      setDragBankIndex(null);
      setIsChecking(false);
      setReadyToProceed(false);
    },
    [clearResetTimers],
  );

  useEffect(() => {
    if (!task) return;
    resetTask(task.phrases);
  }, [taskIndex, task, resetTask]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearResetTimers(), [clearResetTimers]);

  const allReadyForCheck = useMemo(
    () =>
      phraseStates.length === 4 &&
      phraseStates.every(
        (p) =>
          p.status === "correct" ||
          (p.status === "idle" && p.ending.length === ENDING_LENGTH),
      ) &&
      phraseStates.some((p) => p.status === "idle"),
    [phraseStates],
  );

  const runBatchCheck = useCallback(() => {
    if (isChecking || readyToProceed) return;

    setIsChecking(true);
    setSelectedBankIndex(null);
    setDragBankIndex(null);

    const outcomes = phraseStates.map((state) => {
      if (state.status === "correct") return true;
      const built = state.ending;
      const expected = getCorrectEnding(state.item.phrase, state.item.correctPhrase);
      return built === expected;
    });

    const newlyCorrect = phraseStates.filter((state, index) => state.status === "idle" && outcomes[index]).length;
    const newlyWrong = phraseStates.filter((state, index) => state.status === "idle" && !outcomes[index]).length;
    if (newlyCorrect > 0) setCorrectCount((c) => c + newlyCorrect);
    if (newlyWrong > 0) setIncorrectCount((c) => c + newlyWrong);

    setPhraseStates((prev) =>
      prev.map((state, index) => {
        if (state.status === "correct") return state;
        return { ...state, status: outcomes[index] ? "correct" : "error" };
      }),
    );

    const allCorrect = outcomes.every(Boolean);

    const timerId = window.setTimeout(() => {
      setPhraseStates((prev) =>
        prev.map((state, index) => {
          if (outcomes[index]) {
            return { ...state, status: "correct" as const };
          }
          return createPhraseState(state.item);
        }),
      );
      setIsChecking(false);
      if (allCorrect) setReadyToProceed(true);
    }, FEEDBACK_MS);

    resetTimersRef.current.push(timerId);
  }, [isChecking, phraseStates, readyToProceed]);

  useEffect(() => {
    if (allReadyForCheck && !isChecking && !readyToProceed) {
      runBatchCheck();
    }
  }, [allReadyForCheck, isChecking, readyToProceed, runBatchCheck]);

  const appendLetter = (phraseIndex: number, letter: string) => {
    if (readyToProceed || isChecking) return;
    setPhraseStates((prev) => {
      const current = prev[phraseIndex];
      if (!current || current.status !== "idle" || current.ending.length >= ENDING_LENGTH) return prev;
      const next = [...prev];
      next[phraseIndex] = { ...current, ending: current.ending + letter };
      return next;
    });
    setSelectedBankIndex(null);
  };

  const clearEnding = (phraseIndex: number) => {
    if (readyToProceed || isChecking) return;
    setPhraseStates((prev) => {
      const current = prev[phraseIndex];
      if (!current || current.status !== "idle" || current.ending.length === 0) return prev;
      const next = [...prev];
      next[phraseIndex] = { ...current, ending: "" };
      return next;
    });
  };

  const handleBankClick = (bankIndex: number) => {
    if (readyToProceed || isChecking) return;
    setSelectedBankIndex((prev) => (prev === bankIndex ? null : bankIndex));
  };

  const handleDragStart = (bankIndex: number, event: DragEvent) => {
    if (readyToProceed || isChecking) return;
    const letter = bankLetters[bankIndex];
    if (!letter) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { bankIndex };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "copy";
    setDragBankIndex(bankIndex);
    setSelectedBankIndex(null);
  };

  const handleDragEnd = () => {
    setDragBankIndex(null);
  };

  const handleDropOnSlot = (phraseIndex: number, event: DragEvent) => {
    event.preventDefault();
    setDragBankIndex(null);
    if (readyToProceed || isChecking) return;

    const raw = event.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;

    try {
      const payload = JSON.parse(raw) as DragPayload;
      const letter = bankLetters[payload.bankIndex];
      const state = phraseStates[phraseIndex];
      if (!letter || !state || state.status !== "idle" || state.ending.length >= ENDING_LENGTH) return;
      appendLetter(phraseIndex, letter);
    } catch {
      // ignore invalid payload
    }
  };

  const handleSlotClick = (phraseIndex: number) => {
    if (readyToProceed || isChecking) return;
    const state = phraseStates[phraseIndex];
    if (!state || state.status !== "idle") return;

    if (selectedBankIndex !== null) {
      const letter = bankLetters[selectedBankIndex];
      if (letter && state.ending.length < ENDING_LENGTH) {
        appendLetter(phraseIndex, letter);
      }
      return;
    }

    if (state.ending.length > 0) {
      clearEnding(phraseIndex);
    }
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(idx);
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    if (!isLastTask) {
      setTaskIndex((i) => i + 1);
      return;
    }
    finishTest();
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

  const interactionLocked = readyToProceed || isChecking;
  const nextButtonLabel = !isLastTask ? "Дальше >" : "Завершить";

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
              disabled={interactionLocked}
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
              disabled={interactionLocked}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.8rem,2.2vw,1.5rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto lg:flex-row lg:gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-2.5">
              {phraseStates.map((state, phraseIndex) => {
                if (state.status === "correct") {
                  return (
                    <div
                      key={`${task.id}-${state.item.id}-${phraseIndex}`}
                      className="rounded-xl border-2 border-solid border-green-500 bg-green-50 px-3 py-2 text-[clamp(0.8rem,2vw,1rem)] font-medium leading-snug text-slate-800 sm:px-4 sm:py-2.5"
                    >
                      {state.item.correctPhrase}
                    </div>
                  );
                }

                const isError = state.status === "error";
                const slotHighlighted = selectedBankIndex !== null || dragBankIndex !== null;

                return (
                  <div
                    key={`${task.id}-${state.item.id}-${phraseIndex}`}
                    className={[
                      "rounded-xl border-2 border-solid px-3 py-2 sm:px-4 sm:py-2.5",
                      isError ? "border-red-500 bg-red-50" : "border-gray-200 bg-white",
                    ].join(" ")}
                  >
                    <div className="flex flex-wrap items-center gap-1 text-[clamp(0.8rem,2vw,1rem)] text-slate-900 sm:gap-1.5">
                      <span className="inline-flex items-center">
                        <span className="font-medium leading-snug">{state.before}</span>
                        <button
                          type="button"
                          onClick={() => handleSlotClick(phraseIndex)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => handleDropOnSlot(phraseIndex, event)}
                          disabled={interactionLocked}
                          className={[
                            ENDING_SLOT,
                            slotHighlighted
                              ? "border-sky-400 bg-white ring-2 ring-sky-200"
                              : state.ending
                                ? "border-gray-400 bg-white text-slate-900 hover:border-indigo-400"
                                : "border-dashed border-gray-300 bg-gray-50 text-slate-400 hover:border-indigo-300",
                          ].join(" ")}
                          aria-label={state.ending ? `Окончание ${state.ending}` : "Пропуск для окончания"}
                        >
                          {state.ending || "\u00a0"}
                        </button>
                      </span>
                      <span className="font-medium leading-snug">{state.after}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 rounded-xl border border-gray-200 bg-slate-50 p-2 sm:p-3 lg:w-[min(42%,11rem)]">
              <div className="mb-2 text-center text-xs font-semibold text-slate-600 sm:text-sm">
                Банк букв
              </div>
              <div className="flex justify-center gap-2 sm:gap-3">
                {bankColumns.map((column, colIndex) => (
                  <div key={colIndex} className="flex flex-col gap-1.5 sm:gap-2">
                    {column.map((letter, rowIndex) => {
                      const bankIndex =
                        colIndex === 0 ? rowIndex : bankColumns[0].length + rowIndex;
                      const selected = selectedBankIndex === bankIndex;
                      const dragging = dragBankIndex === bankIndex;
                      return (
                        <button
                          key={`${letter}-${bankIndex}`}
                          type="button"
                          draggable={!interactionLocked}
                          onDragStart={(event) => handleDragStart(bankIndex, event)}
                          onDragEnd={handleDragEnd}
                          onClick={() => handleBankClick(bankIndex)}
                          disabled={interactionLocked}
                          className={[
                            CELL,
                            "border-gray-400 bg-white text-slate-900 hover:border-indigo-400",
                            !interactionLocked ? "cursor-grab active:cursor-grabbing" : "",
                            selected ? "!border-blue-500 bg-sky-50 ring-2 ring-blue-300" : "",
                            dragging ? "opacity-60" : "",
                          ].join(" ")}
                          aria-label={`Буква ${letter}`}
                          aria-pressed={selected}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {readyToProceed && (
            <div className="mt-2 flex shrink-0 justify-center sm:mt-3">
              <button
                type="button"
                onClick={handleNextTask}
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
