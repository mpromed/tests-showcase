"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks, type PhraseItem } from "./tasks-data";

type BankCell = {
  id: string;
  letter: string;
} | null;

type PhraseUiState = {
  bank: BankCell[];
  slots: (string | null)[];
  slotBankIndexes: (number | null)[];
  status: "idle" | "correct" | "error";
  selectedBankIndex: number | null;
};

type DragPayload = {
  phraseIndex: number;
  bankIndex: number;
};

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeWord(value: string) {
  return value.trim().toLowerCase();
}

function createPhraseUiState(item: PhraseItem): PhraseUiState {
  const len = Array.from(item.correctWord).length;
  const bank = shuffle(
    Array.from(item.letters).map((letter, index) => ({
      id: `${letter}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      letter,
    })),
  );
  return {
    bank,
    slots: Array(len).fill(null),
    slotBankIndexes: Array(len).fill(null),
    status: "idle",
    selectedBankIndex: null,
  };
}

function createTaskState(taskPhrases: PhraseItem[]) {
  return taskPhrases.map((phrase) => createPhraseUiState(phrase));
}

function clearOtherPhraseSelections(prev: PhraseUiState[], activePhraseIndex: number) {
  return prev.map((state, index) =>
    index !== activePhraseIndex && state.selectedBankIndex !== null
      ? { ...state, selectedBankIndex: null }
      : state,
  );
}

const DRAG_MIME = "application/x-test69-letter";

const CELL_SIZE =
  "h-[clamp(1.625rem,4.2vw,2.5rem)] w-[clamp(1.625rem,4.2vw,2.5rem)] text-[clamp(0.8125rem,2.2vw,1.125rem)]";

const BANK_CELL_BASE = [
  "flex shrink-0 items-center justify-center rounded-lg border-2 font-semibold transition-colors",
  CELL_SIZE,
].join(" ");

const SLOT_CELL_BASE = [
  "flex shrink-0 items-center justify-center rounded-lg border-2 font-semibold transition-colors",
  CELL_SIZE,
].join(" ");

export default function Test69Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [phraseStates, setPhraseStates] = useState<PhraseUiState[]>(() =>
    createTaskState(tasks[0]?.phrases ?? []),
  );
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [dragSource, setDragSource] = useState<DragPayload | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const resetTimersRef = useRef<number[]>([]);

  const task = tasks[taskIndex];
  const phrases = task?.phrases ?? [];
  const isLastTask = taskIndex >= tasks.length - 1;

  const clearResetTimers = useCallback(() => {
    for (const timerId of resetTimersRef.current) window.clearTimeout(timerId);
    resetTimersRef.current = [];
  }, []);

  useEffect(() => {
    clearResetTimers();
    setPhraseStates(createTaskState(phrases));
    setReadyToProceed(false);
    setIsChecking(false);
    setDragSource(null);
  }, [taskIndex, clearResetTimers, phrases]);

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

  const handleTaskSelect = (nextIndex: number) => {
    setTaskIndex(nextIndex);
  };

  const goNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setTaskIndex((i) => i + 1);
  };

  const validatePhrase = (phraseIndex: number) => {
    const phrase = phrases[phraseIndex];
    const state = phraseStates[phraseIndex];
    if (!phrase || !state || state.status !== "idle") return;
    if (!state.slots.every((slot) => slot !== null)) return;

    const built = state.slots.join("");
    const isCorrect = normalizeWord(built) === normalizeWord(phrase.correctWord);

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setPhraseStates((prev) => {
        const next = [...prev];
        next[phraseIndex] = {
          ...next[phraseIndex]!,
          status: "correct",
          selectedBankIndex: null,
        };
        if (next.every((item) => item.status === "correct")) {
          setReadyToProceed(true);
        }
        return next;
      });
      return;
    }

    setIncorrectCount((c) => c + 1);
    setIsChecking(true);
    setPhraseStates((prev) => {
      const next = [...prev];
      next[phraseIndex] = { ...next[phraseIndex]!, status: "error", selectedBankIndex: null };
      return next;
    });

    const timerId = window.setTimeout(() => {
      setPhraseStates((prev) => {
        const next = [...prev];
        next[phraseIndex] = createPhraseUiState(phrase);
        return next;
      });
      setIsChecking(false);
    }, 700);
    resetTimersRef.current.push(timerId);
  };

  const placeLetter = (phraseIndex: number, bankIndex: number, slotIndex: number) => {
    if (readyToProceed || isChecking) return;

    setPhraseStates((prev) => {
      const current = prev[phraseIndex];
      const phrase = phrases[phraseIndex];
      if (!current || !phrase || current.status !== "idle") return prev;

      const bankCell = current.bank[bankIndex];
      if (!bankCell) return prev;

      const next = [...prev];
      const nextState: PhraseUiState = {
        ...current,
        bank: [...current.bank],
        slots: [...current.slots],
        slotBankIndexes: [...current.slotBankIndexes],
        selectedBankIndex: null,
      };

      if (nextState.slots[slotIndex]) {
        const prevBankIndex = nextState.slotBankIndexes[slotIndex];
        const prevLetter = nextState.slots[slotIndex];
        if (prevBankIndex !== null && prevLetter) {
          nextState.bank[prevBankIndex] = {
            id: `${prevLetter}-${prevBankIndex}-return`,
            letter: prevLetter,
          };
        }
      }

      nextState.slots[slotIndex] = bankCell.letter;
      nextState.slotBankIndexes[slotIndex] = bankIndex;
      nextState.bank[bankIndex] = null;
      next[phraseIndex] = nextState;
      return next;
    });
  };

  useEffect(() => {
    if (readyToProceed || isChecking) return;
    phraseStates.forEach((state, phraseIndex) => {
      if (state.status !== "idle") return;
      if (!state.slots.every((slot) => slot !== null)) return;
      validatePhrase(phraseIndex);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phraseStates, readyToProceed, isChecking]);

  const handleBankClick = (phraseIndex: number, bankIndex: number) => {
    if (readyToProceed || isChecking) return;
    const state = phraseStates[phraseIndex];
    if (!state || state.status !== "idle" || !state.bank[bankIndex]) return;

    setDragSource((current) =>
      current && current.phraseIndex !== phraseIndex ? null : current,
    );
    setPhraseStates((prev) => {
      const next = clearOtherPhraseSelections(prev, phraseIndex);
      const current = next[phraseIndex];
      if (!current) return prev;
      next[phraseIndex] = {
        ...current,
        selectedBankIndex: current.selectedBankIndex === bankIndex ? null : bankIndex,
      };
      return next;
    });
  };

  const handleSlotClick = (phraseIndex: number, slotIndex: number) => {
    if (readyToProceed || isChecking) return;
    const state = phraseStates[phraseIndex];
    if (!state || state.status !== "idle") return;

    setDragSource((current) =>
      current && current.phraseIndex !== phraseIndex ? null : current,
    );

    if (state.selectedBankIndex !== null) {
      placeLetter(phraseIndex, state.selectedBankIndex, slotIndex);
      return;
    }

    if (!state.slots[slotIndex]) {
      setPhraseStates((prev) => clearOtherPhraseSelections(prev, phraseIndex));
      return;
    }

    setPhraseStates((prev) => {
      const next = clearOtherPhraseSelections(prev, phraseIndex);
      const current = next[phraseIndex];
      if (!current) return prev;
      const bankIndex = current.slotBankIndexes[slotIndex];
      const letter = current.slots[slotIndex];
      if (bankIndex === null || !letter) return prev;

      const nextState: PhraseUiState = {
        ...current,
        bank: [...current.bank],
        slots: [...current.slots],
        slotBankIndexes: [...current.slotBankIndexes],
      };
      nextState.slots[slotIndex] = null;
      nextState.slotBankIndexes[slotIndex] = null;
      nextState.bank[bankIndex] = { id: `${letter}-${bankIndex}-return`, letter };
      next[phraseIndex] = nextState;
      return next;
    });
  };

  const handleDragStart = (phraseIndex: number, bankIndex: number, event: DragEvent) => {
    if (readyToProceed || isChecking) return;
    const state = phraseStates[phraseIndex];
    if (!state || state.status !== "idle" || !state.bank[bankIndex]) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { phraseIndex, bankIndex };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setDragSource(payload);
    setPhraseStates((prev) => {
      const next = clearOtherPhraseSelections(prev, phraseIndex);
      const current = next[phraseIndex];
      if (current?.selectedBankIndex !== null) {
        next[phraseIndex] = { ...current, selectedBankIndex: null };
      }
      return next;
    });
  };

  const handleDragEnd = () => {
    setDragSource(null);
  };

  const handleDropOnSlot = (phraseIndex: number, slotIndex: number, event: DragEvent) => {
    event.preventDefault();
    setDragSource(null);
    if (readyToProceed || isChecking) return;
    const raw = event.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as DragPayload;
      if (payload.phraseIndex !== phraseIndex) return;
      placeLetter(phraseIndex, payload.bankIndex, slotIndex);
    } catch {
      // ignore invalid payload
    }
  };

  if (!task) return null;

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
              disabled={isChecking}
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
              disabled={isChecking}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.875rem,2.4vw,1.75rem)] font-medium leading-tight text-slate-900">
            Соберите слово из букв
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto sm:space-y-2 md:space-y-3">
            {phrases.map((phrase, phraseIndex) => {
              const state = phraseStates[phraseIndex];
              if (!state) return null;

              if (state.status === "correct") {
                return (
                  <div
                    key={`${task.id}-${phraseIndex}`}
                    className="rounded-lg border-2 border-green-500 bg-[#ecfdf5] px-2 py-1.5 text-[clamp(0.875rem,2vw,1.125rem)] text-slate-900 sm:rounded-xl sm:px-3 sm:py-2"
                  >
                    {phrase.phrase}
                    {phrase.correctWord}
                  </div>
                );
              }

              const isError = state.status === "error";

              return (
                <div
                  key={`${task.id}-${phraseIndex}`}
                  className={[
                    "rounded-lg border-2 px-2 py-1.5 transition-colors sm:rounded-xl sm:px-3 sm:py-2",
                    isError ? "border-red-500 bg-red-50" : "border-gray-200 bg-white",
                  ].join(" ")}
                >
                  <div className="mb-1.5 flex flex-wrap justify-center gap-1 rounded-lg border border-gray-200 bg-slate-50 px-2 py-1.5 sm:mb-2 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:py-2">
                    {state.bank.map((cell, bankIndex) => {
                      const selected = state.selectedBankIndex === bankIndex;
                      return (
                        <button
                          key={cell?.id ?? `empty-${bankIndex}`}
                          type="button"
                          draggable={Boolean(cell)}
                          onDragStart={(event) => handleDragStart(phraseIndex, bankIndex, event)}
                          onDragEnd={handleDragEnd}
                          onClick={() => handleBankClick(phraseIndex, bankIndex)}
                          disabled={!cell || readyToProceed || isChecking}
                          className={[
                            BANK_CELL_BASE,
                            cell
                              ? "cursor-grab border-gray-300 bg-white hover:border-indigo-400 active:cursor-grabbing"
                              : "cursor-default border-transparent bg-transparent",
                            selected
                              ? "!border-blue-500 bg-[#e0f2fe] ring-2 ring-blue-400 text-slate-900"
                              : "text-slate-900",
                          ].join(" ")}
                          aria-label={cell ? `Буква ${cell.letter}` : "Пустая ячейка банка"}
                        >
                          {cell?.letter ?? ""}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 text-[clamp(0.875rem,2vw,1.125rem)] text-slate-900 sm:gap-1.5 md:gap-2">
                    <span className="font-medium leading-tight">{phrase.phrase}</span>
                    {state.slots.map((slotValue, slotIndex) => {
                      const slotsHighlighted =
                        state.selectedBankIndex !== null ||
                        dragSource?.phraseIndex === phraseIndex;
                      return (
                        <button
                          key={`${phraseIndex}-slot-${slotIndex}`}
                          type="button"
                          onClick={() => handleSlotClick(phraseIndex, slotIndex)}
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => handleDropOnSlot(phraseIndex, slotIndex, event)}
                          disabled={readyToProceed || isChecking}
                          className={[
                            SLOT_CELL_BASE,
                            slotsHighlighted
                              ? [
                                  "!border-sky-500 bg-white ring-2 ring-sky-300",
                                  slotValue ? "text-slate-900" : "text-slate-400",
                                ].join(" ")
                              : slotValue
                                ? "border-gray-400 bg-white text-slate-900 hover:border-indigo-400"
                                : "border-dashed border-gray-300 bg-gray-50 text-slate-400 hover:border-indigo-300",
                          ].join(" ")}
                          aria-label={slotValue ? `Буква ${slotValue}` : "Пустая ячейка слова"}
                        >
                          {slotValue ?? ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {readyToProceed && !isLastTask && (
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

        {readyToProceed && isLastTask && (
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
