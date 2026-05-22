"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { analogTasks, formatAnalogPair, type AnalogTask } from "./tasks-data";

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function normWord(s: string) {
  return s.trim().toLowerCase();
}

export default function Test50Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const task: AnalogTask = analogTasks[taskIndex]!;

  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const [locked, setLocked] = useState<Record<number, boolean>>({});
  const [wrongRowIndex, setWrongRowIndex] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const wrongFlashTimerRef = useRef<number | null>(null);

  const clearWrongFlash = useCallback(() => {
    if (wrongFlashTimerRef.current) {
      clearTimeout(wrongFlashTimerRef.current);
      wrongFlashTimerRef.current = null;
    }
  }, []);

  const variantOrderByRow = useMemo(
    () => task.analogs.map((a) => shuffle([...a.wordVariants])),
    [taskIndex, task.analogs],
  );

  const resetTask = useCallback(() => {
    clearWrongFlash();
    setWrongRowIndex(null);
    setLocked({});
    setSelectedWord(null);
    setSelectedRowIndex(null);
    setReadyToProceed(false);
  }, [clearWrongFlash]);

  useEffect(() => {
    resetTask();
  }, [taskIndex, resetTask]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearWrongFlash(), [clearWrongFlash]);

  const isTaskComplete = useMemo(
    () => task.analogs.every((_, idx) => locked[idx]),
    [task.analogs, locked],
  );

  useEffect(() => {
    if (isTaskComplete && !readyToProceed) setReadyToProceed(true);
  }, [isTaskComplete, readyToProceed]);

  const fieldLocked = readyToProceed;

  function tryAnswer(rowIndex: number, word: string) {
    const item = task.analogs[rowIndex];
    if (!item || locked[rowIndex]) return;

    if (normWord(word) === normWord(item.correctWord)) {
      clearWrongFlash();
      setWrongRowIndex(null);
      setLocked((prev) => ({ ...prev, [rowIndex]: true }));
      setCorrectCount((c) => c + 1);
      setSelectedWord(null);
      setSelectedRowIndex(null);
      return;
    }

    setIncorrectCount((c) => c + 1);
    clearWrongFlash();
    setWrongRowIndex(rowIndex);
    wrongFlashTimerRef.current = window.setTimeout(() => {
      setWrongRowIndex(null);
      wrongFlashTimerRef.current = null;
    }, 750);
    setSelectedWord(null);
    setSelectedRowIndex(null);
  }

  const onWordClick = (rowIndex: number, word: string) => {
    if (fieldLocked || locked[rowIndex]) return;

    const toggleOff = selectedWord === word && selectedRowIndex === rowIndex;
    setSelectedWord(toggleOff ? null : word);
    setSelectedRowIndex(toggleOff ? null : rowIndex);
  };

  const onTargetClick = (rowIndex: number) => {
    if (fieldLocked || locked[rowIndex]) return;
    if (selectedWord && selectedRowIndex === rowIndex) {
      tryAnswer(rowIndex, selectedWord);
    }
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

  const isLastTask = taskIndex >= analogTasks.length - 1;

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
                setTaskIndex(Math.max(0, Math.min(analogTasks.length - 1, Number(e.target.value))))
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={fieldLocked}
            >
              {analogTasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {analogTasks.length}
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

        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Выберите слово по аналогии
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {task.analogs.map((item, rowIndex) => {
            const isRowLocked = Boolean(locked[rowIndex]);
            const isWrong = wrongRowIndex === rowIndex;
            const variants = (variantOrderByRow[rowIndex] ?? item.wordVariants).filter(
              (w) => !isRowLocked || normWord(w) !== normWord(item.correctWord),
            );

            const targetBorder = isRowLocked
              ? "2px solid #10b981"
              : isWrong
                ? "2px solid #ef4444"
                : "1px solid #e5e7eb";
            const targetBg = isRowLocked ? "#ecfdf5" : "#ffffff";

            return (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "stretch",
                  gap: 12,
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  background: "#ffffff",
                  padding: "12px 14px",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                }}
              >
                <div
                  style={{
                    flex: "0 1 22%",
                    minWidth: 0,
                    display: "flex",
                    alignItems: "center",
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    color: "#0f172a",
                    textTransform: "uppercase",
                  }}
                >
                  {formatAnalogPair(item.analog)}
                </div>

                <button
                  type="button"
                  disabled={fieldLocked || isRowLocked}
                  onClick={() => onTargetClick(rowIndex)}
                  style={{
                    flex: "1 1 30%",
                    minWidth: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    minHeight: 52,
                    padding: "10px 16px",
                    borderRadius: 10,
                    border: targetBorder,
                    background: targetBg,
                    fontSize: 15,
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    color: isRowLocked ? "#059669" : "#0f172a",
                    textTransform: "uppercase",
                    cursor: isRowLocked ? "default" : "pointer",
                    transition: "border-color 0.15s, background 0.15s",
                  }}
                >
                  <span>{item.firstWord}</span>
                  <span style={{ color: "#94a3b8", fontWeight: 500 }}>–</span>
                  {isRowLocked ? (
                    <span style={{ color: "#059669" }}>{item.correctWord.toUpperCase()}</span>
                  ) : (
                    <span
                      style={{
                        display: "inline-flex",
                        minWidth: 72,
                        minHeight: 28,
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 6,
                        border: "1px solid #d1d5db",
                        background: "#f8fafc",
                        color: "#94a3b8",
                        fontWeight: 600,
                        fontSize: 14,
                      }}
                    >
                      …
                    </span>
                  )}
                </button>

                <div
                  style={{
                    flex: "1 1 48%",
                    minWidth: 0,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 8,
                  }}
                >
                  {!isRowLocked &&
                    variants.map((w, wIdx) => {
                      const picked = selectedWord === w && selectedRowIndex === rowIndex;
                      return (
                        <button
                          key={`${w}-${wIdx}`}
                          type="button"
                          disabled={fieldLocked}
                          onClick={() => onWordClick(rowIndex, w)}
                          style={{
                            padding: "10px 18px",
                            borderRadius: 10,
                            border: picked ? "2px solid #10b981" : "1px solid #e5e7eb",
                            background: picked ? "#ecfdf5" : "#f8fafc",
                            fontWeight: 600,
                            fontSize: 15,
                            color: "#0f172a",
                            cursor: "pointer",
                          }}
                        >
                          {w}
                        </button>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>

        {readyToProceed && !isLastTask ? (
          <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => setTaskIndex((i) => i + 1)}
              className="rounded-full bg-emerald-600 px-10 py-3 text-xl font-normal text-white shadow transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Дальше &gt;
            </button>
          </div>
        ) : null}

        {readyToProceed && isLastTask ? (
          <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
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
