/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { prefixTasks, type PrefixTask } from "./tasks-data";

type Outcome = "correct" | "incorrect";

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function formatMergedSentence(parts: string[], prefix: string) {
  const stem = parts[1] ?? "";
  const prefixWithoutHyphen = prefix.replace(/-+$/, "");
  return `${parts[0]}${prefixWithoutHyphen}${stem}`;
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/** Скрываем кнопки банка слева направо: в пропусках ровно столько копий p, сколько вставлено. */
function isPrefixBankSlotVisible(prefixes: string[], filled: Array<string | null>, pIdx: number) {
  const p = prefixes[pIdx]!;
  const rankAmongSame = prefixes.filter((x, j) => j < pIdx && x === p).length;
  const usedCount = filled.filter((f) => f === p).length;
  return rankAmongSame >= usedCount;
}

export default function TestCode08Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const task: PrefixTask = prefixTasks[taskIndex]!;

  const [selectedPrefix, setSelectedPrefix] = useState<string | null>(null);
  const [selectedBlankIndex, setSelectedBlankIndex] = useState<number | null>(null);
  const [filled, setFilled] = useState<Array<string | null>>([]);
  const [lockedCorrect, setLockedCorrect] = useState<boolean[]>([]);
  const [validation, setValidation] = useState<Array<boolean | null>>([]);
  const [attempt, setAttempt] = useState(0);
  const [isValidating, setIsValidating] = useState(false);
  /** Задание проверено, все пропуски верны; ждём «Дальше >» / «Завершить» */
  const [readyToProceed, setReadyToProceed] = useState(false);
  /** Попап «всё верно» как в test-02-main */
  const [feedback, setFeedback] = useState<"correct" | null>(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  // One blank = one final outcome based on the FIRST validation.
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});
  // Не запускать validate сразу после смены задания, пока filled сброшен
  const skipAutoValidateRef = useRef(false);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const isLastTask = taskIndex >= prefixTasks.length - 1;

  useEffect(() => {
    const n = task.sentences.length;
    skipAutoValidateRef.current = true;
    setReadyToProceed(false);
    setFeedback(null);
    setFilled(new Array(n).fill(null));
    setLockedCorrect(new Array(n).fill(false));
    setValidation(new Array(n).fill(null));
    setSelectedPrefix(null);
    setSelectedBlankIndex(null);
    setAttempt(0);
    setIsValidating(false);
  }, [taskIndex]);

  const blankKey = (taskId: number, idx: number) => `${taskId}:${idx}`;

  const registerFirst = (key: string, isCorrect: boolean) => {
    if (firstOutcomeRef.current[key]) return;
    firstOutcomeRef.current[key] = isCorrect ? "correct" : "incorrect";
    if (isCorrect) {
      correctCountRef.current += 1;
      setCorrectCount(correctCountRef.current);
    } else {
      incorrectCountRef.current += 1;
      setIncorrectCount(incorrectCountRef.current);
    }
  };

  const allFilled = useMemo(() => filled.length > 0 && filled.every((v) => v !== null), [filled]);

  const validate = () => {
    if (!allFilled || isValidating) return;
    if (readyToProceed) return;
    setIsValidating(true);

    const norm = (s: string | null) => String(s ?? "").trim().toLowerCase();
    const results: boolean[] = filled.map((val, idx) => {
      if (lockedCorrect[idx]) return true;
      const correct = task.sentences[idx]!.correctPrefix;
      return norm(val) === norm(correct);
    });

    // stats: register first outcome per blank (only once)
    for (let i = 0; i < results.length; i++) {
      if (lockedCorrect[i]) continue;
      registerFirst(blankKey(task.id, i), results[i]!);
    }

    setValidation(results);
    const allCorrect = results.every(Boolean);

    if (allCorrect) {
      setFeedback("correct");
      window.setTimeout(() => setFeedback(null), 900);
      window.setTimeout(() => {
        setIsValidating(false);
        setReadyToProceed(true);
      }, 400);
      return;
    }

    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);

    if (nextAttempt >= 3) {
      // lock correct ones; clear incorrect
      const newLocked = results.map((r) => r);
      const newFilled = filled.map((v, idx) => (results[idx] ? v : null));
      setLockedCorrect(newLocked);
      window.setTimeout(() => {
        setFilled(newFilled);
        setValidation(new Array(task.sentences.length).fill(null));
        setSelectedPrefix(null);
        setSelectedBlankIndex(null);
        setIsValidating(false);
      }, 1000);
      return;
    }

    // reset everything on retry
    window.setTimeout(() => {
      setFilled(new Array(task.sentences.length).fill(null));
      setValidation(new Array(task.sentences.length).fill(null));
      setSelectedPrefix(null);
      setSelectedBlankIndex(null);
      setIsValidating(false);
    }, 1000);
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    if (isLastTask) return;
    setTaskIndex((i) => i + 1);
  };

  useEffect(() => {
    if (skipAutoValidateRef.current) {
      if (filled.length === task.sentences.length && filled.every((v) => v === null)) {
        skipAutoValidateRef.current = false;
      }
      return;
    }
    if (!allFilled) return;
    if (isValidating) return;
    if (readyToProceed) return;
    validate();
  }, [allFilled, isValidating, readyToProceed, filled, taskIndex, task.sentences.length]);

  const onPrefixClick = (p: string) => {
    if (readyToProceed) return;
    if (isValidating) return;
    if (selectedBlankIndex !== null) {
      if (lockedCorrect[selectedBlankIndex]) return;
      setFilled((prev) => {
        const next = [...prev];
        next[selectedBlankIndex] = p;
        return next;
      });
      setSelectedPrefix(null);
      setSelectedBlankIndex(null);
      return;
    }
    setSelectedPrefix((prev) => (prev === p ? null : p));
  };

  const onBlankClick = (idx: number) => {
    if (readyToProceed) return;
    if (isValidating) return;
    if (lockedCorrect[idx]) return;

    if (selectedPrefix) {
      setFilled((prev) => {
        const next = [...prev];
        next[idx] = selectedPrefix;
        return next;
      });
      setSelectedPrefix(null);
      setSelectedBlankIndex(null);
      return;
    }

    setSelectedBlankIndex((prev) => (prev === idx ? null : idx));
  };

  const clearBlank = (idx: number) => {
    if (readyToProceed) return;
    if (isValidating) return;
    if (lockedCorrect[idx]) return;
    setFilled((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  };

  const fillCorrect = () => {
    if (readyToProceed) return;
    if (isValidating) return;
    setFilled(task.sentences.map((s) => s.correctPrefix));
    setSelectedPrefix(null);
    setSelectedBlankIndex(null);
    setValidation(new Array(task.sentences.length).fill(null));
  };

  const fillRandom = () => {
    if (readyToProceed) return;
    if (isValidating) return;
    const pool = shuffle(task.prefixes);
    setFilled(task.sentences.map((_, idx) => pool[idx % pool.length] ?? null));
    setSelectedPrefix(null);
    setSelectedBlankIndex(null);
    setValidation(new Array(task.sentences.length).fill(null));
  };

  useTestDebugShortcuts({
    disabled: isValidating || readyToProceed,
    onFillRandom: fillRandom,
    onFillCorrect: fillCorrect,
    allowWhenTyping: true,
  });
  useTestAutoRun({
    totalSteps: prefixTasks.length,
    fillRandom,
    fillCorrect,
    submitCurrent: () => {
      if (readyToProceed) handleNextTask();
      else validate();
    },
    disabled: isValidating,
  });

  const finishTest = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    const result: TestResult = {
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount: correctCountRef.current,
      incorrectCount: incorrectCountRef.current,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    onComplete(result);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        {/* Шапка как в test-02-main */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={taskIndex}
              onChange={(e) => setTaskIndex(Math.max(0, Math.min(prefixTasks.length - 1, Number(e.target.value))))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isValidating || readyToProceed}
            >
              {prefixTasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {prefixTasks.length}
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
              disabled={isValidating}
            >
              Завершить тест
            </button>
          </div>
        </div>

      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
          Добавьте приставку к глаголу
        </div>
      </div>

      <div
        style={{
          borderRadius: 16,
          border: "1px solid #e5e7eb",
          background: "#ffffff",
          padding: 16,
          boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
          marginBottom: 16,
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          justifyContent: "center",
        }}
      >
        {task.prefixes.map((p, pIdx) => {
          if (!isPrefixBankSlotVisible(task.prefixes, filled, pIdx)) return null;
          const active = selectedPrefix === p;
          const highlight = selectedBlankIndex !== null;
          return (
            <button
              key={`${p}-${pIdx}`}
              type="button"
              onClick={() => onPrefixClick(p)}
              disabled={isValidating || readyToProceed}
              style={{
                minWidth: 92,
                padding: "12px 14px",
                borderRadius: 14,
                border: active || highlight ? "2px solid #00CED1" : "2px solid #e5e7eb",
                background: active ? "#e6fffe" : "#f8fafc",
                fontWeight: 400,
                fontSize: 24,
                cursor: isValidating || readyToProceed ? "not-allowed" : "pointer",
                opacity: 1,
                transition: "all 0.15s ease",
              }}
            >
              {p}
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {task.sentences.map((s, idx) => {
          const parts = s.text.split("___");
          const val = filled[idx];
          const isLocked = lockedCorrect[idx];
          const v = validation[idx];
          const isCorrect = v === true || isLocked;
          const isIncorrect = v === false;
          const blankActive = selectedBlankIndex === idx;
          const canPlaceHere = selectedPrefix !== null && val === null;

          const cardBorder =
            isCorrect ? "#10b981" : isIncorrect ? "#ef4444" : blankActive || canPlaceHere ? "#00CED1" : "#e5e7eb";
          const cardBg = isCorrect ? "#ecfdf5" : isIncorrect ? "#fef2f2" : "#ffffff";

          return (
            <div
              key={idx}
              style={{
                borderRadius: 16,
                border: `1px solid ${cardBorder}`,
                background: cardBg,
                padding: 14,
                boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              {isCorrect && val ? (
                <span style={{ fontSize: 20, color: "#0f172a" }}>
                  {formatMergedSentence(parts, val)}
                </span>
              ) : (
                <>
                  <span style={{ fontSize: 20, color: "#0f172a" }}>{parts[0]}</span>
                  <button
                    type="button"
                    onClick={() => (val ? clearBlank(idx) : onBlankClick(idx))}
                    disabled={isValidating || isLocked || readyToProceed}
                    style={{
                      minWidth: 88,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: isIncorrect ? "2px solid #ef4444" : "2px solid #cbd5e1",
                      background: val ? "#e6fffe" : "#f1f5f9",
                      fontWeight: 400,
                      fontSize: 20,
                      cursor: isValidating || isLocked || readyToProceed ? "not-allowed" : "pointer",
                      opacity: isLocked ? 0.75 : 1,
                    }}
                  >
                    {val ?? "___"}
                  </button>
                  <span style={{ fontSize: 20, color: "#0f172a" }}>{parts[1] ?? ""}</span>
                </>
              )}
            </div>
          );
        })}
      </div>

        {readyToProceed && !isLastTask && (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={handleNextTask}
              className="transition-[filter] hover:brightness-95 active:brightness-90"
              style={{
                height: 50,
                minWidth: 240,
                padding: "0 28px",
                borderRadius: 999,
                background: "#10b981",
                color: "#ffffff",
                fontWeight: 400,
                fontSize: 24,
                lineHeight: 1,
                border: "0",
                cursor: "pointer",
              }}
            >
              Дальше &gt;
            </button>
          </div>
        )}

        {readyToProceed && isLastTask && (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={finishTest}
              className="transition-[filter] hover:brightness-95 active:brightness-90"
              style={{
                height: 50,
                minWidth: 240,
                padding: "0 28px",
                borderRadius: 999,
                background: "#10b981",
                color: "#ffffff",
                fontWeight: 400,
                fontSize: 24,
                lineHeight: 1,
                border: "0",
                cursor: "pointer",
              }}
            >
              Завершить
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      )}
    </div>
  );
}

