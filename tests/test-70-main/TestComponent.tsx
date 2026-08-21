"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks, type WordItem } from "./tasks-data";

type BankCell = {
  id: string;
  letter: string;
} | null;

type WordUiState = {
  status: "idle" | "correct" | "error";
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
  return value.trim().toUpperCase();
}

function splitWord(word: string) {
  return Array.from(word);
}

function createBank(lettersList: string): BankCell[] {
  return shuffle(
    Array.from(lettersList).map((letter, index) => ({
      id: `${letter}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      letter,
    })),
  );
}

function createWordStates(wordsList: WordItem[]): WordUiState[] {
  return wordsList.map(() => ({ status: "idle" }));
}

function isTargetLetter(letter: string, targetLetter: string) {
  return normalizeWord(letter) === normalizeWord(targetLetter);
}

const CELL_SIZE =
  "h-[clamp(1.625rem,4.2vw,2.5rem)] w-[clamp(1.625rem,4.2vw,2.5rem)] text-[clamp(0.8125rem,2.2vw,1.125rem)]";

const WORD_CELL_IDLE = [
  "flex shrink-0 items-center justify-center rounded-lg border-2 border-gray-400 bg-white font-semibold text-slate-900",
  CELL_SIZE,
].join(" ");

const WORD_CELL_ACTIVE = [
  "flex shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 font-semibold transition-colors !border-sky-500 bg-white text-slate-900 ring-2 ring-sky-300",
  CELL_SIZE,
].join(" ");

const BANK_CELL_BASE = [
  "flex shrink-0 items-center justify-center rounded-lg border-2 font-semibold transition-colors",
  CELL_SIZE,
].join(" ");

export default function Test70Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [bank, setBank] = useState<BankCell[]>(() => createBank(tasks[0]?.lettersList ?? ""));
  const [wordStates, setWordStates] = useState<WordUiState[]>(() =>
    createWordStates(tasks[0]?.wordsList ?? []),
  );
  const [selectedBankIndex, setSelectedBankIndex] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const resetTimersRef = useRef<number[]>([]);

  const task = tasks[taskIndex];
  const wordsList = task?.wordsList ?? [];
  const isLastTask = taskIndex >= tasks.length - 1;

  const clearResetTimers = useCallback(() => {
    for (const timerId of resetTimersRef.current) window.clearTimeout(timerId);
    resetTimersRef.current = [];
  }, []);

  useEffect(() => {
    clearResetTimers();
    if (!task) return;
    setBank(createBank(task.lettersList));
    setWordStates(createWordStates(task.wordsList));
    setSelectedBankIndex(null);
    setReadyToProceed(false);
    setIsChecking(false);
  }, [taskIndex, task, clearResetTimers]);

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

  const markAllCorrect = useCallback((next: WordUiState[]) => {
    if (next.every((item) => item.status === "correct")) {
      setReadyToProceed(true);
    }
  }, []);

  const handleBankClick = (bankIndex: number) => {
    if (readyToProceed || isChecking) return;
    if (!bank[bankIndex]) return;

    setSelectedBankIndex((current) => (current === bankIndex ? null : bankIndex));
  };

  const handleTargetClick = (wordIndex: number, letterIndex: number) => {
    if (readyToProceed || isChecking || selectedBankIndex === null) return;

    const word = wordsList[wordIndex];
    const state = wordStates[wordIndex];
    const bankCell = bank[selectedBankIndex];
    if (!word || !state || state.status !== "idle" || !bankCell) return;

    const letters = splitWord(word.baseWord);
    if (!isTargetLetter(letters[letterIndex] ?? "", task?.targetLetter ?? "")) return;

    const built = letters
      .map((char, idx) => (idx === letterIndex ? bankCell.letter : char))
      .join("");

    if (normalizeWord(built) === normalizeWord(word.correctWord)) {
      setCorrectCount((c) => c + 1);
      setSelectedBankIndex(null);
      setWordStates((prev) => {
        const next = [...prev];
        next[wordIndex] = { status: "correct" };
        markAllCorrect(next);
        return next;
      });
      return;
    }

    setIncorrectCount((c) => c + 1);
    setSelectedBankIndex(null);
    setIsChecking(true);
    setWordStates((prev) => {
      const next = [...prev];
      next[wordIndex] = { status: "error" };
      return next;
    });

    const timerId = window.setTimeout(() => {
      setWordStates((prev) => {
        const next = [...prev];
        next[wordIndex] = { status: "idle" };
        return next;
      });
      setIsChecking(false);
    }, 700);
    resetTimersRef.current.push(timerId);
  };

  if (!task) return null;

  const bankActive = selectedBankIndex !== null;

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
            {`Замените букву "${task.targetLetter}" на любую другую, чтобы получилось новое слово`}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          <div className="mb-1.5 flex shrink-0 flex-wrap justify-center gap-1 rounded-xl border border-gray-200 bg-slate-50 px-2 py-1.5 sm:mb-2 sm:gap-1.5 sm:px-3 sm:py-2">
            {bank.map((cell, bankIndex) => {
              const selected = selectedBankIndex === bankIndex;
              return (
                <button
                  key={cell?.id ?? `empty-${bankIndex}`}
                  type="button"
                  onClick={() => handleBankClick(bankIndex)}
                  disabled={!cell || readyToProceed || isChecking}
                  className={[
                    BANK_CELL_BASE,
                    cell
                      ? "cursor-pointer border-gray-300 bg-white hover:border-indigo-400"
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

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto sm:space-y-1.5 md:space-y-2">
            {wordsList.map((word, wordIndex) => {
              const state = wordStates[wordIndex];
              if (!state) return null;

              if (state.status === "correct") {
                return (
                  <div
                    key={`${task.id}-${wordIndex}`}
                    className="rounded-lg border-2 border-green-500 bg-[#ecfdf5] px-2 py-1.5 text-[clamp(0.875rem,2vw,1.125rem)] font-medium text-slate-900 sm:rounded-xl sm:px-3 sm:py-2"
                  >
                    {word.correctWord}
                  </div>
                );
              }

              const isError = state.status === "error";
              const letters = splitWord(word.baseWord);

              return (
                <div
                  key={`${task.id}-${wordIndex}`}
                  className={[
                    "rounded-lg border-2 px-2 py-1.5 transition-colors sm:rounded-xl sm:px-3 sm:py-2",
                    isError ? "border-red-500 bg-red-50" : "border-gray-200 bg-white",
                  ].join(" ")}
                >
                  <div className="flex flex-wrap items-center gap-1 text-slate-900 sm:gap-1.5 md:gap-2">
                    {letters.map((letter, letterIndex) => {
                      const isTarget = isTargetLetter(letter, task.targetLetter);
                      const cellActive = bankActive && isTarget;

                      if (!isTarget || !cellActive) {
                        return (
                          <span key={`${wordIndex}-${letterIndex}`} className={WORD_CELL_IDLE}>
                            {letter}
                          </span>
                        );
                      }

                      return (
                        <button
                          key={`${wordIndex}-${letterIndex}`}
                          type="button"
                          onClick={() => handleTargetClick(wordIndex, letterIndex)}
                          disabled={readyToProceed || isChecking}
                          className={WORD_CELL_ACTIVE}
                          aria-label={`Заменить букву ${letter}`}
                        >
                          {letter}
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
