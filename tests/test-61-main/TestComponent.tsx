"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  TASKS,
  gapCountForWord,
  parseWordSegments,
  type TaskDef,
} from "./tasks-data";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function wordKey(cardIndex: number, wordIndex: number) {
  return `${cardIndex}-${wordIndex}`;
}

function letterBankLabel(letter: string) {
  return letter.length <= 2 ? letter.toUpperCase() : letter;
}

function normLetter(s: string) {
  return s.trim().toUpperCase();
}

/** В начале слова — заглавная буква; слоги (2+ символа) без смены регистра */
function displayInsertedLetter(letter: string, word: string, gapIndex: number): string {
  if (letter.length > 1) return letterBankLabel(letter);
  const segments = parseWordSegments(word);
  let offsetBeforeGap = 0;
  for (let i = 0; i < gapIndex; i++) {
    offsetBeforeGap += segments[i]?.length ?? 0;
  }
  return offsetBeforeGap === 0 ? letter.toUpperCase() : letter.toLowerCase();
}

type GapResult = "correct" | "incorrect";

function buildEmptyFills(task: TaskDef): Record<string, (string | null)[]> {
  const fills: Record<string, (string | null)[]> = {};
  task.cards.forEach((card, ci) => {
    card.words.forEach((w, wi) => {
      const n = gapCountForWord(w.word);
      fills[wordKey(ci, wi)] = Array.from({ length: n }, () => null);
    });
  });
  return fills;
}

export default function Test61Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [fills, setFills] = useState<Record<string, (string | null)[]>>(() =>
    buildEmptyFills(TASKS[0]!),
  );
  const [checked, setChecked] = useState(false);
  const [gapResults, setGapResults] = useState<Record<string, GapResult[]>>({});
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const checkedTaskRef = useRef(false);

  const currentTask: TaskDef = TASKS[taskIndex]!;

  const letterBankOrder = useMemo(
    () => shuffle([...currentTask.letters]),
    [taskIndex, currentTask.letters],
  );

  const resetRound = useCallback(() => {
    setFills(buildEmptyFills(currentTask));
    setSelectedLetter(null);
    setChecked(false);
    setGapResults({});
    checkedTaskRef.current = false;
  }, [currentTask]);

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

  const isWordFilled = useCallback(
    (cardIndex: number, wordIndex: number) => {
      const key = wordKey(cardIndex, wordIndex);
      const arr = fills[key];
      if (!arr?.length) return true;
      return arr.every((v) => v !== null && v !== "");
    },
    [fills],
  );

  const isCardFilled = useCallback(
    (cardIndex: number) => {
      const card = currentTask.cards[cardIndex];
      if (!card) return false;
      return card.words.every((_, wi) => isWordFilled(cardIndex, wi));
    },
    [currentTask.cards, isWordFilled],
  );

  const isTaskFilled = useMemo(() => {
    return currentTask.cards.every((card, ci) =>
      card.words.every((_, wi) => isWordFilled(ci, wi)),
    );
  }, [currentTask.cards, isWordFilled]);

  const fieldLocked = checked;

  const runCheck = useCallback(() => {
    if (checkedTaskRef.current) return;
    checkedTaskRef.current = true;

    let taskCorrect = 0;
    let taskIncorrect = 0;
    const results: Record<string, GapResult[]> = {};

    currentTask.cards.forEach((card, ci) => {
      card.words.forEach((w, wi) => {
        const key = wordKey(ci, wi);
        const filled = fills[key] ?? [];
        const expected = w.correctLetters;
        const gapResults: GapResult[] = filled.map((letter, gi) => {
          const ok = normLetter(letter ?? "") === normLetter(expected[gi] ?? "");
          if (ok) taskCorrect += 1;
          else taskIncorrect += 1;
          return ok ? "correct" : "incorrect";
        });
        results[key] = gapResults;
      });
    });

    setGapResults(results);
    setCorrectCount((c) => c + taskCorrect);
    setIncorrectCount((c) => c + taskIncorrect);
    setChecked(true);
    setSelectedLetter(null);
  }, [currentTask.cards, fills]);

  useEffect(() => {
    if (!isTaskFilled || checked) return;
    runCheck();
  }, [isTaskFilled, checked, runCheck]);

  const toggleLetter = (letter: string) => {
    if (fieldLocked) return;
    setSelectedLetter((prev) => (prev === letter ? null : letter));
  };

  const onGapClick = (cardIndex: number, wordIndex: number, gapIndex: number) => {
    if (fieldLocked) return;
    const key = wordKey(cardIndex, wordIndex);
    const arr = fills[key];
    if (!arr) return;

    // Если пропуск уже заполнен — по клику возвращаем слово в исходное состояние (с пропуском).
    if (arr[gapIndex] != null) {
      setFills((prev) => {
        const next = [...(prev[key] ?? [])];
        next[gapIndex] = null;
        return { ...prev, [key]: next };
      });
      return;
    }

    if (!selectedLetter) return;

    setFills((prev) => {
      const next = [...(prev[key] ?? [])];
      next[gapIndex] = selectedLetter;
      return { ...prev, [key]: next };
    });
  };

  const handleTaskSelect = (idx: number) => {
    const n = Number(idx);
    if (Number.isNaN(n) || !Number.isFinite(n)) return;
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(n))));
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
        : "grid-cols-1 md:grid-cols-2 lg:grid-cols-4";

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6">
      <div className="mx-auto max-w-[1200px]">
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

        <div className="mb-6 text-center">
          <h2 className="text-2xl font-medium text-slate-900 sm:text-[28px]">Выберите слог</h2>
          <p className="mt-1.5 text-base font-semibold text-slate-600">
            Нажмите на слог, затем на пропуск в слове
          </p>
        </div>

        <div className="mb-8 flex flex-wrap justify-center gap-3">
          {letterBankOrder.map((letter) => {
            const active = selectedLetter === letter;
            return (
              <button
                key={letter}
                type="button"
                disabled={fieldLocked}
                onClick={() => toggleLetter(letter)}
                className={[
                  "min-w-[3.5rem] rounded-lg px-5 py-2.5 text-lg font-semibold tracking-wide transition-shadow",
                  "bg-sky-100 text-slate-900 shadow-sm",
                  fieldLocked ? "cursor-not-allowed opacity-50" : "hover:bg-sky-200",
                  active ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-slate-100" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {letterBankLabel(letter)}
              </button>
            );
          })}
        </div>

        <div className={`grid gap-4 sm:gap-5 ${gridClass}`}>
          {currentTask.cards.map((card, cardIndex) => {
            const cardFilled = isCardFilled(cardIndex);
            const cardAllCorrect =
              checked &&
              card.words.every((_, wi) => {
                const key = wordKey(cardIndex, wi);
                const res = gapResults[key];
                return res?.length && res.every((r) => r === "correct");
              });

            return (
              <div
                key={card.id}
                className={[
                  "rounded-xl border p-4 shadow-sm transition-colors sm:p-5",
                  checked && cardAllCorrect
                    ? "border-emerald-400 bg-[#E8F5E9]"
                    : cardFilled && !checked
                      ? "border-sky-300 bg-white"
                      : "border-slate-200 bg-white",
                ].join(" ")}
              >
                <ul className="flex flex-col gap-3 text-left text-base leading-snug text-slate-900 sm:text-[17px]">
                  {card.words.map((row, wordIndex) => {
                    const segments = parseWordSegments(row.word);
                    const key = wordKey(cardIndex, wordIndex);
                    const filledArr = fills[key] ?? [];
                    const resultsArr = gapResults[key];

                    return (
                      <li
                        key={row.id}
                        className="flex flex-wrap items-baseline gap-x-0.5 gap-y-1"
                      >
                        {segments.map((seg, segIndex) => {
                          const gapIndex = segIndex;
                          const hasGapBefore = segIndex < segments.length - 1;
                          const letter = filledArr[gapIndex];
                          const result = resultsArr?.[gapIndex];

                          return (
                            <span key={segIndex} className="inline-flex items-baseline">
                              <span className="whitespace-pre">{seg}</span>
                              {hasGapBefore ? (
                                checked && letter != null ? (
                                  <span
                                    className={[
                                      "inline-flex min-w-[1.25rem] justify-center font-semibold",
                                      result === "correct"
                                        ? "text-emerald-600"
                                        : "text-red-600",
                                    ].join(" ")}
                                  >
                                    {displayInsertedLetter(letter, row.word, gapIndex)}
                                  </span>
                                ) : letter != null ? (
                                  <button
                                    type="button"
                                    disabled={fieldLocked}
                                    onClick={() => onGapClick(cardIndex, wordIndex, gapIndex)}
                                    className={[
                                      "mx-0.5 inline-flex h-[1.45em] min-w-[1.65em] shrink-0 items-center justify-center rounded border align-baseline text-sm leading-none",
                                      "border-sky-300 bg-[#E1F0FF] font-semibold text-slate-900",
                                      fieldLocked
                                        ? "cursor-not-allowed opacity-60"
                                        : "hover:border-sky-400 hover:bg-sky-200",
                                    ].join(" ")}
                                    aria-label="Убрать слог"
                                  >
                                    {displayInsertedLetter(letter, row.word, gapIndex)}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={fieldLocked}
                                    onClick={() => onGapClick(cardIndex, wordIndex, gapIndex)}
                                    className={[
                                      "mx-0.5 inline-flex h-[1.45em] min-w-[1.65em] shrink-0 items-center justify-center rounded border align-baseline text-sm leading-none",
                                      "border-sky-300 bg-[#E1F0FF] text-slate-600",
                                      fieldLocked
                                        ? "cursor-not-allowed opacity-60"
                                        : "hover:border-sky-400 hover:bg-sky-200",
                                      selectedLetter && !fieldLocked
                                        ? "border-emerald-500 bg-emerald-50"
                                        : "",
                                    ]
                                      .filter(Boolean)
                                      .join(" ")}
                                    aria-label="Пропуск слога"
                                  >
                                    …
                                  </button>
                                )
                              ) : null}
                            </span>
                          );
                        })}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        {checked && !isLastTask ? (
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

        {checked && isLastTask ? (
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
