"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { TASKS, type TaskDef } from "./tasks-data";

type WordState = "idle" | "wrong" | "correct";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function normWord(s: string) {
  return s.trim().toLowerCase();
}

export default function Test44Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [wordStates, setWordStates] = useState<Record<string, WordState>>({});
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [taskComplete, setTaskComplete] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const currentTask: TaskDef = TASKS[taskIndex]!;
  const isLastTask = taskIndex >= TASKS.length - 1;

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const showCorrectFeedback = useCallback(() => {
    clearFeedbackTimer();
    setFeedback("correct");
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 900);
  }, [clearFeedbackTimer]);

  const resetRound = useCallback(() => {
    clearFeedbackTimer();
    setFeedback(null);
    setWordStates({});
    setAttemptsUsed(0);
    setTaskComplete(false);
  }, [clearFeedbackTimer]);

  useEffect(() => {
    resetRound();
  }, [taskIndex, resetRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearFeedbackTimer(), [clearFeedbackTimer]);

  const handleTaskSelect = (idx: number) => {
    const n = Number(idx);
    if (Number.isNaN(n) || !Number.isFinite(n)) return;
    const clamped = Math.max(0, Math.min(TASKS.length - 1, Math.trunc(n)));
    setTaskIndex(clamped);
  };

  const finishTask = () => {
    setTaskComplete(true);
    setWordStates((prev) => {
      const next = { ...prev };
      for (const w of currentTask.words) {
        if (normWord(w) === normWord(currentTask.correctWord)) {
          next[w] = "correct";
        }
      }
      return next;
    });
  };

  const onWordClick = (word: string) => {
    if (taskComplete) return;
    const state = wordStates[word];
    if (state === "correct" || state === "wrong") return;

    const isCorrect = normWord(word) === normWord(currentTask.correctWord);

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setWordStates((prev) => ({ ...prev, [word]: "correct" }));
      setTaskComplete(true);
      showCorrectFeedback();
      return;
    }

    setIncorrectCount((c) => c + 1);
    setWordStates((prev) => ({ ...prev, [word]: "wrong" }));
    const nextAttempts = attemptsUsed + 1;
    setAttemptsUsed(nextAttempts);

    if (nextAttempts >= 2) {
      finishTask();
    }
  };

  const handleNextTask = () => {
    if (taskIndex >= TASKS.length - 1) return;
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

  const exerciseLabel = useMemo(() => {
    const n = currentTask.id;
    return `Упражнение ${n}`;
  }, [currentTask.id]);

  return (
    <div className="min-h-screen bg-[#eef1f4] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {currentTask.id} из {TASKS.length}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(Math.floor(elapsedMs / 1000))}</span>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Завершить тест
            </button>
          </div>
        </div>

        {feedback && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-green-500 p-8 text-6xl text-white" aria-hidden>
              ✓
            </div>
          </div>
        )}

        <h2 className="mb-8 text-center text-2xl font-bold text-slate-900 sm:text-[32px] sm:leading-tight">
          Выберите лишнее слово
        </h2>

        <div className="w-full rounded-2xl border border-slate-200/80 bg-white px-4 py-5 shadow-sm sm:px-6 sm:py-6">
          <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
            <p className="shrink-0 text-lg font-normal text-slate-900 sm:text-xl">
              {exerciseLabel}
            </p>
            <div
              className="flex min-w-0 w-full flex-1 flex-wrap items-center justify-center gap-3 sm:gap-4"
              role="group"
              aria-label="Варианты слов"
            >
              {currentTask.words.map((word) => {
                const state = wordStates[word] ?? "idle";
                const disabled = state === "wrong" || (taskComplete && state !== "correct");

                return (
                  <button
                    key={word}
                    type="button"
                    disabled={disabled}
                    onClick={() => onWordClick(word)}
                    className={[
                      "rounded-lg border px-5 py-2.5 text-lg font-normal text-black transition-[border-color,background-color] sm:px-6 sm:py-3 sm:text-xl",
                      state === "correct"
                        ? "border-[#52c41a] bg-[#e6f7ed]"
                        : state === "wrong"
                          ? "border-[#d32f2f] bg-[#fde8e8]"
                          : "border-[#e0e0e0] bg-[#f8f9fa] hover:border-[#c8c8c8]",
                      disabled ? "cursor-default" : "cursor-pointer",
                      disabled && state !== "wrong" ? "opacity-60" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {taskComplete ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={isLastTask ? finishTest : handleNextTask}
              className="rounded-full bg-emerald-500 px-10 py-3 text-xl font-normal text-white shadow transition-[filter] hover:brightness-95 active:brightness-90 sm:min-w-[240px] sm:px-12 sm:py-3.5 sm:text-2xl"
            >
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
