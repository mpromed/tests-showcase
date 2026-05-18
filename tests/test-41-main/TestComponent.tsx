"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { TASKS, type TaskDef } from "./tasks-data";

const ELLIPSIS = "\u2026";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function normPrep(s: string) {
  return s.trim().toLowerCase();
}

function splitPhrase(phrase: string): [string, string] {
  const normalized = phrase.replace(/\.\.\./g, ELLIPSIS);
  const parts = normalized.split(/\s*\u2026\s*/);
  if (parts.length >= 2) {
    return [parts[0] ?? "", parts[1] ?? ""];
  }
  const parts2 = phrase.split(/\s*\.\.\.\s*/);
  if (parts2.length >= 2) {
    return [parts2[0] ?? "", parts2[1] ?? ""];
  }
  return [phrase, ""];
}

function gapKey(cardIndex: number, phraseIndex: number) {
  return `${cardIndex}-${phraseIndex}`;
}

function prepBankLabel(p: string) {
  return p.length <= 4 ? p.toUpperCase() : p;
}

export default function Test41Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedPrep, setSelectedPrep] = useState<string | null>(null);
  const [filled, setFilled] = useState<Record<string, string>>({});
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  /** Краткая красная рамка у пропуска после неверного ответа */
  const [wrongGapKey, setWrongGapKey] = useState<string | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const wrongFlashTimerRef = useRef<number | null>(null);

  const clearWrongFlashTimer = useCallback(() => {
    if (wrongFlashTimerRef.current) {
      clearTimeout(wrongFlashTimerRef.current);
      wrongFlashTimerRef.current = null;
    }
  }, []);

  const currentTask: TaskDef = TASKS[taskIndex]!;

  const resetRound = useCallback(() => {
    clearWrongFlashTimer();
    setWrongGapKey(null);
    setFilled({});
    setSelectedPrep(null);
  }, [clearWrongFlashTimer]);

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

  useEffect(() => () => clearWrongFlashTimer(), [clearWrongFlashTimer]);

  const isCardComplete = useCallback(
    (cardIndex: number) => {
      const card = currentTask.cards[cardIndex];
      if (!card) return false;
      return card.phrases.every((_, pi) => filled[gapKey(cardIndex, pi)]);
    },
    [currentTask.cards, filled],
  );

  const isTaskComplete = useMemo(() => {
    return currentTask.cards.every((card, ci) =>
      card.phrases.every((_, pi) => filled[gapKey(ci, pi)]),
    );
  }, [currentTask.cards, filled]);

  const fieldLocked = isTaskComplete;

  const togglePrep = (p: string) => {
    if (fieldLocked) return;
    setSelectedPrep((prev) => (prev === p ? null : p));
  };

  const onGapClick = (cardIndex: number, phraseIndex: number, correctPreposition: string) => {
    if (fieldLocked) return;
    const key = gapKey(cardIndex, phraseIndex);
    if (filled[key]) return;
    if (!selectedPrep) return;

    if (normPrep(selectedPrep) === normPrep(correctPreposition)) {
      clearWrongFlashTimer();
      setWrongGapKey(null);
      setFilled((prev) => ({ ...prev, [key]: correctPreposition }));
      setCorrectCount((c) => c + 1);
      setSelectedPrep(null);
    } else {
      setIncorrectCount((c) => c + 1);
      clearWrongFlashTimer();
      setWrongGapKey(key);
      wrongFlashTimerRef.current = window.setTimeout(() => {
        setWrongGapKey(null);
        wrongFlashTimerRef.current = null;
      }, 750);
    }
  };

  const handleTaskSelect = (idx: number) => {
    const n = Number(idx);
    if (Number.isNaN(n) || !Number.isFinite(n)) return;
    const clamped = Math.max(0, Math.min(TASKS.length - 1, Math.trunc(n)));
    setTaskIndex(clamped);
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

  const isLastTask = taskIndex >= TASKS.length - 1;
  const gridCols = currentTask.cards.length;
  const gridClass =
    gridCols === 1
      ? "grid-cols-1"
      : gridCols === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 md:grid-cols-3";

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6">
      <div className="mx-auto max-w-[1100px]">
        {/* Шапка как test-02-main */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              disabled={fieldLocked}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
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

        {/* Заголовок + банк */}
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-medium text-slate-900 sm:text-[28px]">Вставьте предлог</h2>
          <p className="mt-1.5 text-base font-semibold text-slate-600">Выберите предлог и нажмите на пропуск во фразе</p>
        </div>

        <div className="mb-8 flex flex-wrap justify-center gap-3">
          {currentTask.prepositions.map((p) => {
            const active = selectedPrep === p;
            return (
              <button
                key={p}
                type="button"
                disabled={fieldLocked}
                onClick={() => togglePrep(p)}
                className={[
                  "min-w-[3.5rem] rounded-lg px-5 py-2.5 text-lg font-semibold tracking-wide transition-shadow",
                  "bg-sky-100 text-slate-900 shadow-sm",
                  fieldLocked ? "cursor-not-allowed opacity-50" : "hover:bg-sky-200",
                  active ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-slate-100" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {prepBankLabel(p)}
              </button>
            );
          })}
        </div>

        {/* Карточки с фразами */}
        <div className={`grid gap-4 sm:gap-5 ${gridClass}`}>
          {currentTask.cards.map((card, cardIndex) => {
            const cardDone = isCardComplete(cardIndex);
            return (
              <div
                key={card.id}
                className={[
                  "rounded-xl border p-4 shadow-sm transition-colors sm:p-5",
                  cardDone ? "border-emerald-400 bg-[#E8F5E9]" : "border-slate-200 bg-white",
                ].join(" ")}
              >
                <ul className="flex flex-col gap-3 text-left text-base leading-snug text-slate-900 sm:text-[17px]">
                  {card.phrases.map((row, phraseIndex) => {
                    const [left, right] = splitPhrase(row.phrase);
                    const key = gapKey(cardIndex, phraseIndex);
                    const value = filled[key];
                    return (
                      <li key={row.id} className="flex flex-wrap items-baseline gap-x-1 gap-y-1">
                        <span>{left}</span>
                        {value ? (
                          <>
                            <span aria-hidden className="select-none">
                              {" "}
                            </span>
                            <span className="font-normal lowercase text-slate-900">{value}</span>
                            <span aria-hidden className="select-none">
                              {" "}
                            </span>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={fieldLocked}
                            onClick={() => onGapClick(cardIndex, phraseIndex, row.correctPreposition)}
                            className={[
                              "inline-flex min-h-[1.75rem] min-w-[2.5rem] items-center justify-center rounded px-1.5 font-medium transition-[box-shadow,background-color] duration-150",
                              "bg-[#E1F0FF] text-slate-700 underline decoration-slate-400 decoration-dotted",
                              wrongGapKey === key ? "ring-2 ring-red-500 ring-offset-1 ring-offset-white" : "",
                              fieldLocked ? "cursor-not-allowed opacity-60" : "hover:bg-sky-200",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          >
                            …
                          </button>
                        )}
                        <span>{right}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        {isTaskComplete && !isLastTask ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={handleNextTask}
              className="rounded-full bg-emerald-600 px-10 py-3 text-xl font-normal text-white shadow transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Дальше &gt;
            </button>
          </div>
        ) : null}

        {isTaskComplete && isLastTask ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full bg-emerald-600 px-10 py-3 text-xl font-normal text-white shadow transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Завершить
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
