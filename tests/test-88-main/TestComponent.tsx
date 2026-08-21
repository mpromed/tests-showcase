"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  MAX_ATTEMPTS,
  computeExtraWordIndices,
  getTaskWords,
  tasks,
} from "./tasks-data";

type WordStatus = "idle" | "selected" | "correct" | "incorrect";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test88Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [wordStatuses, setWordStatuses] = useState<WordStatus[]>([]);
  const [attempt, setAttempt] = useState(1);
  const [taskFinished, setTaskFinished] = useState(false);
  const [showResultPhrase, setShowResultPhrase] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const words = useMemo(() => (task ? getTaskWords(task) : []), [task]);
  const extraIndices = useMemo(
    () => (task ? computeExtraWordIndices(task.phrase, task.correctPhrase) : new Set<number>()),
    [task],
  );

  const resetRound = useCallback(() => {
    if (!task) return;
    const w = getTaskWords(task);
    setWordStatuses(w.map(() => "idle"));
    setAttempt(1);
    setTaskFinished(false);
    setShowResultPhrase(false);
    setReadyToProceed(false);
  }, [task]);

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

  const toggleWord = (index: number) => {
    if (taskFinished) return;
    setWordStatuses((prev) => {
      const status = prev[index];
      if (status === "correct") return prev;
      const next = [...prev];
      if (status === "incorrect" || status === "selected") {
        next[index] = "idle";
      } else {
        next[index] = "selected";
      }
      return next;
    });
  };

  const handleCheck = () => {
    if (taskFinished || !task) return;

    let missedExtra = false;
    let hasIncorrect = false;
    const next = [...wordStatuses];

    for (let i = 0; i < words.length; i += 1) {
      if (next[i] === "correct") continue;

      const isExtra = extraIndices.has(i);
      const isSelected = next[i] === "selected" || next[i] === "incorrect";

      if (isExtra && isSelected) {
        next[i] = "correct";
      } else if (isExtra && !isSelected) {
        missedExtra = true;
      } else if (!isExtra && isSelected) {
        next[i] = "incorrect";
        hasIncorrect = true;
      }
    }

    const success = !missedExtra && !hasIncorrect;
    setWordStatuses(next);

    if (success) {
      setShowResultPhrase(true);
      setTaskFinished(true);
      setReadyToProceed(true);
      setCorrectCount((c) => c + 1);
      return;
    }

    if (attempt < MAX_ATTEMPTS) {
      setAttempt((a) => a + 1);
      return;
    }

    setTaskFinished(true);
    setReadyToProceed(true);
    setIncorrectCount((c) => c + 1);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setReadyToProceed(false);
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

  const getWordStyle = (index: number, status: WordStatus) => {
    const base = {
      borderRadius: 10,
      border: "2px solid #D1D5DB",
      background: "#ffffff",
      color: "#0f172a",
      padding: "6px 10px",
      fontSize: "clamp(0.85rem, 2.2vw, 1.05rem)",
      fontWeight: 500,
      lineHeight: 1.3,
      transition: "all 0.15s ease",
      boxSizing: "border-box" as const,
    };

    if (status === "selected") {
      return {
        ...base,
        border: "2px solid #94a3b8",
        background: "#e2e8f0",
      };
    }
    if (status === "correct") {
      return {
        ...base,
        border: "2px solid #10b981",
        background: "#BDFBDE",
        cursor: "default",
      };
    }
    if (status === "incorrect") {
      return {
        ...base,
        border: "2px solid #ef4444",
        background: "#FFD6D6",
        cursor: "pointer",
      };
    }
    return {
      ...base,
      cursor: taskFinished ? "default" : "pointer",
    };
  };

  if (!task) return null;

  const visibleWordIndices = showResultPhrase
    ? words.map((_, i) => i).filter((i) => !extraIndices.has(i))
    : words.map((_, i) => i);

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

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="shrink-0 rounded-2xl border border-gray-200 bg-white p-3 shadow sm:p-5">
            {showResultPhrase ? (
              <div
                className="rounded-xl border-2 border-green-500 bg-[#ecfdf5] px-3 py-4 text-center text-[clamp(0.95rem,2.5vw,1.25rem)] font-medium leading-relaxed text-slate-900 sm:px-4 sm:py-5"
              >
                {task.correctPhrase}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                  {visibleWordIndices.map((index) => {
                    const status = wordStatuses[index] ?? "idle";
                    const disabled = status === "correct" || taskFinished;
                    return (
                      <button
                        key={`${task.id}-w-${index}`}
                        type="button"
                        onClick={() => toggleWord(index)}
                        disabled={disabled}
                        style={{
                          ...getWordStyle(index, status),
                          opacity: disabled && status !== "correct" ? 0.7 : 1,
                        }}
                      >
                        {words[index]}
                      </button>
                    );
                  })}
                </div>

                {!taskFinished ? (
                  <div className="mt-4 flex flex-col items-center gap-2 sm:mt-5">
                    <button
                      type="button"
                      onClick={handleCheck}
                      className="rounded-full border-0 bg-[#5540F0] px-6 py-2 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
                    >
                      Проверить
                    </button>
                    <div className="text-sm text-slate-600">Попытка {attempt} из {MAX_ATTEMPTS}</div>
                  </div>
                ) : null}
              </>
            )}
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
