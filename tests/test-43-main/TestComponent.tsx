"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { CARDS_BY_LEVEL, TASKS, type PhraseDef, type TaskDef } from "./tasks-data";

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

function gapKey(phraseId: number) {
  return `p-${phraseId}`;
}

function prepBankLabel(p: string) {
  return p.length <= 6 ? p.toUpperCase() : p;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

type Level = 1 | 2 | 3;

export default function Test43Main({ config, onComplete }: TestComponentProps) {
  const [level, setLevel] = useState<Level>(1);
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedPrep, setSelectedPrep] = useState<string | null>(null);
  const [filled, setFilled] = useState<Record<string, string>>({});
  const [usedPrepositions, setUsedPrepositions] = useState<Set<string>>(() => new Set());
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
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

  const activePhrases = useMemo(() => {
    const n = CARDS_BY_LEVEL[level];
    return currentTask.phrases.slice(0, n);
  }, [currentTask.phrases, level]);

  const prepBankOrder = useMemo(
    () => shuffle([...currentTask.prepositions]),
    [taskIndex, level, currentTask.prepositions],
  );

  const availablePrepositions = useMemo(() => {
    return prepBankOrder.filter((p) => !usedPrepositions.has(normPrep(p)));
  }, [prepBankOrder, usedPrepositions]);

  const resetRound = useCallback(() => {
    clearWrongFlashTimer();
    setWrongGapKey(null);
    setFilled({});
    setUsedPrepositions(new Set());
    setSelectedPrep(null);
  }, [clearWrongFlashTimer]);

  useEffect(() => {
    resetRound();
  }, [taskIndex, level, resetRound]);

  useEffect(() => {
    if (selectedPrep && !availablePrepositions.some((p) => normPrep(p) === normPrep(selectedPrep))) {
      setSelectedPrep(null);
    }
  }, [availablePrepositions, selectedPrep]);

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

  const isPhraseComplete = useCallback(
    (phrase: PhraseDef) => Boolean(filled[gapKey(phrase.id)]),
    [filled],
  );

  const isTaskComplete = useMemo(() => {
    return activePhrases.every((p) => filled[gapKey(p.id)]);
  }, [activePhrases, filled]);

  const fieldLocked = isTaskComplete;

  const togglePrep = (p: string) => {
    if (fieldLocked) return;
    setSelectedPrep((prev) => (prev === p ? null : p));
  };

  const onGapClick = (phrase: PhraseDef) => {
    if (fieldLocked) return;
    const key = gapKey(phrase.id);
    if (filled[key]) return;
    if (!selectedPrep) return;

    if (normPrep(selectedPrep) === normPrep(phrase.correctPreposition)) {
      clearWrongFlashTimer();
      setWrongGapKey(null);
      setFilled((prev) => ({ ...prev, [key]: phrase.correctPreposition }));
      setUsedPrepositions((prev) => {
        const next = new Set(prev);
        next.add(normPrep(phrase.correctPreposition));
        return next;
      });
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

  const cardCount = activePhrases.length;
  const gridClass =
    cardCount <= 2
      ? "grid-cols-2 grid-rows-1 w-full"
      : cardCount <= 4
        ? "grid-cols-2 grid-rows-2 w-full"
        : "grid-cols-3 grid-rows-2 w-full";

  const difficultyOptions: { value: Level; label: string }[] = [
    { value: 1, label: "Уровень 1" },
    { value: 2, label: "Уровень 2" },
    { value: 3, label: "Уровень 3" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-100 px-3 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto flex min-h-0 w-full max-w-[1100px] flex-1 flex-col">
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow sm:mb-5">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as Level)}
              disabled={fieldLocked}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Выбор уровня"
            >
              {difficultyOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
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

        <div className="mb-3 shrink-0 text-center sm:mb-4">
          <h2 className="text-2xl font-medium text-slate-900 sm:text-[28px]">Вставьте предлог</h2>
          <p className="mt-1.5 text-base font-semibold text-slate-600">
            Выберите предлог и нажмите на пропуск во фразе
          </p>
        </div>

        <div className="mb-3 flex shrink-0 flex-wrap justify-center gap-3 sm:mb-4">
          {availablePrepositions.map((p) => {
            const active = selectedPrep === p;
            return (
              <button
                key={p}
                type="button"
                disabled={fieldLocked}
                onClick={() => togglePrep(p)}
                className={[
                  "min-w-[3.25rem] rounded-lg px-4 py-2.5 text-base font-semibold tracking-wide transition-shadow sm:text-lg",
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

        <div className={`grid min-h-0 flex-1 auto-rows-fr gap-3 sm:gap-4 ${gridClass}`}>
          {activePhrases.map((row) => {
            const [left, right] = splitPhrase(row.phrase);
            const key = gapKey(row.id);
            const value = filled[key];
            const cardDone = isPhraseComplete(row);
            const imgSrc = `/tests/${config.id}/media/images/${row.image}`;

            return (
              <div
                key={row.id}
                className={[
                  "flex min-h-0 flex-col overflow-hidden rounded-xl border shadow-sm transition-colors",
                  cardDone ? "border-emerald-400 bg-[#E8F5E9]" : "border-slate-200 bg-white",
                ].join(" ")}
              >
                <p className="shrink-0 px-3 pb-2 pt-3 text-center text-base font-medium leading-snug text-slate-900 sm:px-4 sm:pt-4 sm:text-lg">
                  <span>{left}</span>
                  {value ? (
                    <>
                      <span aria-hidden> </span>
                      <span className="font-normal lowercase">{value}</span>
                      <span aria-hidden> </span>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={fieldLocked}
                      onClick={() => onGapClick(row)}
                      className={[
                        "mx-0.5 inline-flex min-h-[1.75rem] min-w-[2.5rem] items-center justify-center rounded px-1.5 align-baseline font-medium transition-[box-shadow,background-color] duration-150",
                        "bg-[#E1F0FF] text-slate-700",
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
                </p>
                <div className="flex min-h-0 flex-1 items-center justify-center bg-white p-2 pt-0 sm:p-3 sm:pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgSrc}
                    alt={row.phrase.replace(/\.\.\.|…/g, "…")}
                    className="max-h-full max-w-full object-contain"
                    draggable={false}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = "1";
                        img.src = "/placeholder.svg";
                      }
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {isTaskComplete && !isLastTask ? (
          <div className="mt-3 flex shrink-0 justify-center sm:mt-4">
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
          <div className="mt-3 flex shrink-0 justify-center sm:mt-4">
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
