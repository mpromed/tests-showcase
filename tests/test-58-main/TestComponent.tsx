/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { syllableTasks } from "./tasks-data";

type Placement = "start" | "end" | null;
type Outcome = "correct" | "incorrect";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function normalizeWord(s: string) {
  return String(s ?? "")
    .trim()
    .toUpperCase()
    .normalize("NFKC");
}

function buildWord(wordPart: string, wordBasis: string, placement: "start" | "end") {
  return placement === "start" ? wordPart + wordBasis : wordBasis + wordPart;
}

export default function Test58Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const task = syllableTasks[taskIndex]!;

  const [placements, setPlacements] = useState<Placement[]>([]);
  const [lockedCorrect, setLockedCorrect] = useState<boolean[]>([]);
  const [validation, setValidation] = useState<Array<boolean | null>>([]);
  const [syllableSelected, setSyllableSelected] = useState(true);
  const [isValidating, setIsValidating] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | null>(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});
  const skipAutoValidateRef = useRef(false);

  const isLastTask = taskIndex >= syllableTasks.length - 1;

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const n = task.words.length;
    skipAutoValidateRef.current = true;
    setReadyToProceed(false);
    setFeedback(null);
    setPlacements(new Array(n).fill(null));
    setLockedCorrect(new Array(n).fill(false));
    setValidation(new Array(n).fill(null));
    setSyllableSelected(true);
    setIsValidating(false);
  }, [taskIndex]);

  const rowKey = (taskId: number, wordId: number) => `${taskId}:${wordId}`;

  const registerFirst = (key: string, ok: boolean) => {
    if (firstOutcomeRef.current[key]) return;
    firstOutcomeRef.current[key] = ok ? "correct" : "incorrect";
    if (ok) {
      correctCountRef.current += 1;
      setCorrectCount(correctCountRef.current);
    } else {
      incorrectCountRef.current += 1;
      setIncorrectCount(incorrectCountRef.current);
    }
  };

  const allPlaced = useMemo(
    () => placements.length > 0 && placements.every((p, i) => lockedCorrect[i] || p !== null),
    [placements, lockedCorrect],
  );

  const validate = () => {
    if (!allPlaced || isValidating || readyToProceed) return;
    setIsValidating(true);

    const results = task.words.map((w, idx) => {
      if (lockedCorrect[idx]) return true;
      const place = placements[idx];
      if (!place) return false;
      const built = buildWord(task.wordPart, w.wordBasis, place);
      return normalizeWord(built) === normalizeWord(w.correctWord);
    });

    for (let i = 0; i < results.length; i++) {
      if (lockedCorrect[i]) continue;
      registerFirst(rowKey(task.id, task.words[i]!.id), results[i]!);
    }

    setValidation(results);
    const newLocked = results.map((r, i) => lockedCorrect[i] || r);
    setLockedCorrect(newLocked);

    const allCorrect = results.every(Boolean);

    if (allCorrect) {
      setFeedback("correct");
      window.setTimeout(() => setFeedback(null), 900);
      window.setTimeout(() => {
        setIsValidating(false);
        setReadyToProceed(true);
      }, 900);
      return;
    }

    window.setTimeout(() => {
      setPlacements((prev) => prev.map((p, i) => (results[i] ? p : null)));
      setValidation((prev) => prev.map((v, i) => (results[i] ? v : null)));
      setIsValidating(false);
      setSyllableSelected(true);
    }, 1000);
  };

  useEffect(() => {
    if (skipAutoValidateRef.current) {
      if (placements.length === task.words.length && placements.every((p) => p === null)) {
        skipAutoValidateRef.current = false;
      }
      return;
    }
    if (!allPlaced) return;
    if (isValidating) return;
    if (readyToProceed) return;
    validate();
  }, [allPlaced, isValidating, readyToProceed, placements, taskIndex, task.words.length]);

  const onSlotClick = (rowIdx: number, side: "start" | "end") => {
    if (readyToProceed || isValidating) return;
    if (lockedCorrect[rowIdx]) return;
    if (placements[rowIdx]) return;

    setPlacements((prev) => {
      const next = [...prev];
      next[rowIdx] = side;
      return next;
    });
    setValidation((prev) => {
      const next = [...prev];
      next[rowIdx] = null;
      return next;
    });
  };

  const clearRow = (rowIdx: number) => {
    if (readyToProceed || isValidating) return;
    if (lockedCorrect[rowIdx]) return;

    setPlacements((prev) => {
      const next = [...prev];
      next[rowIdx] = null;
      return next;
    });
    setValidation((prev) => {
      const next = [...prev];
      next[rowIdx] = null;
      return next;
    });
    setSyllableSelected(true);
  };

  const finishTest = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount: correctCountRef.current,
      incorrectCount: incorrectCountRef.current,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  };

  const gapButtonStyle = (rowIdx: number, side: "start" | "end") => {
    const v = validation[rowIdx];
    const placed = placements[rowIdx];
    const highlight = syllableSelected && !placed;
    return {
      minWidth: 52,
      padding: "10px 14px",
      borderRadius: 10,
      border: highlight ? "2px solid #00CED1" : "1px solid #c7d2fe",
      background: "#e0f2fe",
      fontWeight: 400,
      fontSize: 18,
      color: "#0f172a",
      cursor: readyToProceed || isValidating || placed ? "default" : "pointer",
      lineHeight: 1,
      userSelect: "none" as const,
    };
  };

  const mergedWordStyle = (rowIdx: number) => {
    const v = validation[rowIdx];
    const isCorrect = v === true || lockedCorrect[rowIdx];
    const isIncorrect = v === false;

    if (isCorrect) {
      return {
        padding: "10px 20px",
        borderRadius: 10,
        border: "1px solid #10B981",
        background: "#ECFDF5",
        fontWeight: 400,
        fontSize: 18,
        color: "#0f172a",
        cursor: "default" as const,
        lineHeight: 1.2,
        userSelect: "none" as const,
      };
    }
    if (isIncorrect) {
      return {
        padding: "10px 20px",
        borderRadius: 10,
        border: "1px solid #FF0000",
        background: "#FFEEEE",
        fontWeight: 400,
        fontSize: 18,
        color: "#0f172a",
        cursor: "default" as const,
        lineHeight: 1.2,
        userSelect: "none" as const,
      };
    }
    return {
      padding: "10px 20px",
      borderRadius: 10,
      border: "1px solid #e5e7eb",
      background: "#FFF5E6",
      fontWeight: 400,
      fontSize: 18,
      color: "#0f172a",
      cursor: readyToProceed || isValidating ? "default" : "pointer",
      lineHeight: 1.2,
      userSelect: "none" as const,
    };
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={taskIndex}
              onChange={(e) =>
                setTaskIndex(Math.max(0, Math.min(syllableTasks.length - 1, Number(e.target.value))))
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isValidating || readyToProceed}
            >
              {syllableTasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {syllableTasks.length}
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
            Вставьте слог в начало или в конец слова
          </div>
        </div>

        <div
          style={{
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            padding: "14px 20px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            marginBottom: 20,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            fontSize: 18,
            color: "#0f172a",
          }}
        >
          <span>Поставить слог</span>
          <button
            type="button"
            onClick={() => {
              if (readyToProceed || isValidating) return;
              setSyllableSelected((s) => !s);
            }}
            disabled={readyToProceed || isValidating}
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              border: syllableSelected ? "2px solid #00CED1" : "1px solid #e5e7eb",
              background: syllableSelected ? "#e6fffe" : "#f8fafc",
              fontWeight: 600,
              fontSize: 18,
              cursor: readyToProceed || isValidating ? "default" : "pointer",
            }}
          >
            {task.wordPart}
          </button>
          <span>в нужное место:</span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            maxWidth: 520,
            width: "100%",
            margin: "0 auto",
            alignItems: "center",
          }}
        >
          {task.words.map((w, rowIdx) => {
            const placement = placements[rowIdx];
            const built =
              placement !== null ? buildWord(task.wordPart, w.wordBasis, placement) : null;

            if (built) {
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => clearRow(rowIdx)}
                  disabled={lockedCorrect[rowIdx] || isValidating || readyToProceed}
                  style={mergedWordStyle(rowIdx)}
                >
                  {built}
                </button>
              );
            }

            return (
              <div
                key={w.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => onSlotClick(rowIdx, "start")}
                  disabled={readyToProceed || isValidating}
                  style={gapButtonStyle(rowIdx, "start")}
                  aria-label={`Вставить слог в начало слова ${w.wordBasis}`}
                >
                  ___
                </button>
                <span
                  style={{
                    fontWeight: 400,
                    fontSize: 18,
                    color: "#0f172a",
                    minWidth: 40,
                    textAlign: "center",
                  }}
                >
                  {w.wordBasis}
                </span>
                <button
                  type="button"
                  onClick={() => onSlotClick(rowIdx, "end")}
                  disabled={readyToProceed || isValidating}
                  style={gapButtonStyle(rowIdx, "end")}
                  aria-label={`Вставить слог в конец слова ${w.wordBasis}`}
                >
                  ___
                </button>
              </div>
            );
          })}
        </div>

        {readyToProceed && !isLastTask ? (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => setTaskIndex((i) => i + 1)}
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
        ) : null}

        {readyToProceed && isLastTask ? (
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
        ) : null}

        {feedback ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
