/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { middleSyllableTasks } from "./tasks-data";

type Outcome = "correct" | "incorrect";
type Side = "left" | "right";
type PlacedPart = { part: string; bankIdx: number };
type RowPlacement = { left: PlacedPart | null; right: PlacedPart | null };
type BankSlot = { part: string; inBank: boolean };

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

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

function initBank(parts: string[]): BankSlot[] {
  return shuffle(parts.map((part) => ({ part, inBank: true })));
}

function buildWord(left: string, basis: string, right: string) {
  return left + basis + right;
}

/** Сопоставление собранных слов с эталоном без учёта порядка строк. */
function validateRowsOrderIndependent(
  rows: RowPlacement[],
  words: { wordBasis: string; correctWord: string }[],
  lockedCorrect: boolean[],
): boolean[] {
  const results = words.map((_, i) => lockedCorrect[i] ?? false);

  const remainingExpected = new Map<string, number>();
  for (const w of words) {
    const key = normalizeWord(w.correctWord);
    remainingExpected.set(key, (remainingExpected.get(key) ?? 0) + 1);
  }

  for (let i = 0; i < words.length; i++) {
    if (!lockedCorrect[i]) continue;
    const row = rows[i];
    if (!row?.left || !row?.right) continue;
    const built = normalizeWord(
      buildWord(row.left.part, words[i]!.wordBasis, row.right!.part),
    );
    const left = remainingExpected.get(built) ?? 0;
    if (left > 0) remainingExpected.set(built, left - 1);
  }

  const unlocked = words.map((_, i) => i).filter((i) => !lockedCorrect[i]);
  const usedCounts = new Map<string, number>();

  for (const rowIdx of unlocked) {
    const row = rows[rowIdx]!;
    const built = normalizeWord(
      buildWord(row.left!.part, words[rowIdx]!.wordBasis, row.right!.part),
    );
    const available =
      (remainingExpected.get(built) ?? 0) - (usedCounts.get(built) ?? 0);
    if (available > 0) {
      results[rowIdx] = true;
      usedCounts.set(built, (usedCounts.get(built) ?? 0) + 1);
    } else {
      results[rowIdx] = false;
    }
  }

  return results;
}

function emptyRows(n: number): RowPlacement[] {
  return Array.from({ length: n }, () => ({ left: null, right: null }));
}

export default function Test59Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const task = middleSyllableTasks[taskIndex]!;

  const [bankSlots, setBankSlots] = useState<BankSlot[]>([]);
  const [rows, setRows] = useState<RowPlacement[]>([]);
  const [selectedBankIdx, setSelectedBankIdx] = useState<number | null>(null);
  const [lockedCorrect, setLockedCorrect] = useState<boolean[]>([]);
  const [validation, setValidation] = useState<Array<boolean | null>>([]);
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

  const isLastTask = taskIndex >= middleSyllableTasks.length - 1;

  const resetTask = () => {
    setBankSlots(initBank(task.wordParts));
    setRows(emptyRows(task.words.length));
    setSelectedBankIdx(null);
    setLockedCorrect(new Array(task.words.length).fill(false));
    setValidation(new Array(task.words.length).fill(null));
    setReadyToProceed(false);
    setFeedback(null);
    setIsValidating(false);
    skipAutoValidateRef.current = true;
  };

  useEffect(() => {
    resetTask();
  }, [taskIndex]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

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

  const isRowComplete = (row: RowPlacement) => Boolean(row.left && row.right);

  const allPlaced = useMemo(
    () =>
      rows.length > 0 &&
      rows.every((row, i) => lockedCorrect[i] || isRowComplete(row)),
    [rows, lockedCorrect],
  );

  const returnToBank = (bankIdx: number) => {
    setBankSlots((prev) =>
      prev.map((slot, i) => (i === bankIdx ? { ...slot, inBank: true } : slot)),
    );
  };

  const takeFromBank = (bankIdx: number) => {
    setBankSlots((prev) =>
      prev.map((slot, i) => (i === bankIdx ? { ...slot, inBank: false } : slot)),
    );
  };

  const clearRow = (rowIdx: number) => {
    if (readyToProceed || isValidating) return;
    if (lockedCorrect[rowIdx]) return;

    const row = rows[rowIdx];
    if (!row) return;

    if (row.left) returnToBank(row.left.bankIdx);
    if (row.right) returnToBank(row.right.bankIdx);

    setRows((prev) => {
      const next = [...prev];
      next[rowIdx] = { left: null, right: null };
      return next;
    });
    setValidation((prev) => {
      const next = [...prev];
      next[rowIdx] = null;
      return next;
    });
    setSelectedBankIdx(null);
  };

  const onBankClick = (bankIdx: number) => {
    if (readyToProceed || isValidating) return;
    if (!bankSlots[bankIdx]?.inBank) return;
    setSelectedBankIdx((prev) => (prev === bankIdx ? null : bankIdx));
  };

  const onSlotClick = (rowIdx: number, side: Side) => {
    if (readyToProceed || isValidating) return;
    if (lockedCorrect[rowIdx]) return;
    if (selectedBankIdx === null) return;

    const row = rows[rowIdx];
    if (!row) return;
    if (side === "left" && row.left) return;
    if (side === "right" && row.right) return;

    const slot = bankSlots[selectedBankIdx];
    if (!slot?.inBank) return;

    const placed: PlacedPart = { part: slot.part, bankIdx: selectedBankIdx };
    takeFromBank(selectedBankIdx);
    setSelectedBankIdx(null);

    setRows((prev) => {
      const next = [...prev];
      const current = next[rowIdx] ?? { left: null, right: null };
      next[rowIdx] =
        side === "left"
          ? { ...current, left: placed }
          : { ...current, right: placed };
      return next;
    });
    setValidation((prev) => {
      const next = [...prev];
      next[rowIdx] = null;
      return next;
    });
  };

  const validate = () => {
    if (!allPlaced || isValidating || readyToProceed) return;
    setIsValidating(true);

    const results = validateRowsOrderIndependent(rows, task.words, lockedCorrect);

    for (let i = 0; i < results.length; i++) {
      if (lockedCorrect[i]) continue;
      registerFirst(rowKey(task.id, task.words[i]!.id), results[i]!);
    }

    setValidation(results);
    setLockedCorrect((prev) => prev.map((locked, i) => locked || results[i]!));

    if (results.every(Boolean)) {
      setFeedback("correct");
      window.setTimeout(() => setFeedback(null), 900);
      window.setTimeout(() => {
        setIsValidating(false);
        setReadyToProceed(true);
      }, 900);
      return;
    }

    window.setTimeout(() => {
      const bankIndicesToReturn: number[] = [];
      const nextRows = rows.map((row, i) => {
        if (results[i]) return row;
        if (row.left) bankIndicesToReturn.push(row.left.bankIdx);
        if (row.right) bankIndicesToReturn.push(row.right.bankIdx);
        return { left: null, right: null };
      });
      setRows(nextRows);
      setBankSlots((prev) =>
        prev.map((slot, i) =>
          bankIndicesToReturn.includes(i) ? { ...slot, inBank: true } : slot,
        ),
      );
      setValidation((prev) => prev.map((v, i) => (results[i] ? v : null)));
      setIsValidating(false);
      setSelectedBankIdx(null);
    }, 1000);
  };

  useEffect(() => {
    if (skipAutoValidateRef.current) {
      if (
        rows.length === task.words.length &&
        rows.every((r) => !r.left && !r.right)
      ) {
        skipAutoValidateRef.current = false;
      }
      return;
    }
    if (!allPlaced) return;
    if (isValidating) return;
    if (readyToProceed) return;
    validate();
  }, [allPlaced, isValidating, readyToProceed, rows, taskIndex, task.words.length]);

  const gapStyle = (active: boolean): CSSProperties => ({
    minWidth: 52,
    padding: "10px 14px",
    borderRadius: 10,
    border: active ? "2px solid #00CED1" : "1px solid #c7d2fe",
    background: "#e0f2fe",
    fontWeight: 400,
    fontSize: 18,
    color: "#0f172a",
    lineHeight: 1,
    userSelect: "none",
  });

  const mergedStyle = (rowIdx: number): CSSProperties => {
    const v = validation[rowIdx];
    if (v === true || lockedCorrect[rowIdx]) {
      return {
        padding: "10px 20px",
        borderRadius: 10,
        border: "1px solid #10B981",
        background: "#ECFDF5",
        fontWeight: 400,
        fontSize: 18,
        color: "#0f172a",
        lineHeight: 1.2,
        userSelect: "none",
      };
    }
    if (v === false) {
      return {
        padding: "10px 20px",
        borderRadius: 10,
        border: "1px solid #FF0000",
        background: "#FFEEEE",
        fontWeight: 400,
        fontSize: 18,
        color: "#0f172a",
        lineHeight: 1.2,
        userSelect: "none",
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
      userSelect: "none",
    };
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
                setTaskIndex(
                  Math.max(0, Math.min(middleSyllableTasks.length - 1, Number(e.target.value))),
                )
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isValidating || readyToProceed}
            >
              {middleSyllableTasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {middleSyllableTasks.length}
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

        <div style={{ textAlign: "center", marginBottom: 8 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Добавьте части слова
          </div>
          <div
            style={{
              marginTop: 8,
              fontSize: 16,
              fontWeight: 400,
              color: "#64748b",
              lineHeight: 1.3,
            }}
          >
            Соберите слова целиком, добавив начало и конец слов
          </div>
        </div>

        <div
          style={{
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            padding: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            marginBottom: 20,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            justifyContent: "center",
          }}
        >
          {bankSlots.map((slot, bankIdx) => (
            <button
              key={bankIdx}
              type="button"
              onClick={() => onBankClick(bankIdx)}
              disabled={!slot.inBank || readyToProceed || isValidating}
              style={{
                minWidth: 48,
                padding: "10px 14px",
                borderRadius: 14,
                border: selectedBankIdx === bankIdx ? "2px solid #00CED1" : "2px solid #e5e7eb",
                background: selectedBankIdx === bankIdx ? "#e6fffe" : "#f8fafc",
                fontWeight: 600,
                fontSize: 16,
                cursor:
                  !slot.inBank || readyToProceed || isValidating ? "default" : "pointer",
                visibility: slot.inBank ? "visible" : "hidden",
                pointerEvents: slot.inBank ? "auto" : "none",
              }}
              aria-hidden={!slot.inBank}
            >
              {slot.part}
            </button>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            maxWidth: 560,
            width: "100%",
            margin: "0 auto",
            alignItems: "center",
          }}
        >
          {task.words.map((w, rowIdx) => {
            const row = rows[rowIdx] ?? { left: null, right: null };
            const complete = isRowComplete(row);

            if (complete) {
              const built = buildWord(row.left!.part, w.wordBasis, row.right!.part);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => clearRow(rowIdx)}
                  disabled={lockedCorrect[rowIdx] || isValidating || readyToProceed}
                  style={mergedStyle(rowIdx)}
                >
                  {built}
                </button>
              );
            }

            if (row.left && !row.right) {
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
                    onClick={() => clearRow(rowIdx)}
                    disabled={lockedCorrect[rowIdx] || isValidating || readyToProceed}
                    style={mergedStyle(rowIdx)}
                  >
                    {row.left.part + w.wordBasis}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSlotClick(rowIdx, "right")}
                    disabled={readyToProceed || isValidating || selectedBankIdx === null}
                    style={gapStyle(selectedBankIdx !== null)}
                    aria-label={`Вставить часть в конец слова ${w.wordBasis}`}
                  >
                    ___
                  </button>
                </div>
              );
            }

            if (!row.left && row.right) {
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
                    onClick={() => onSlotClick(rowIdx, "left")}
                    disabled={readyToProceed || isValidating || selectedBankIdx === null}
                    style={gapStyle(selectedBankIdx !== null)}
                    aria-label={`Вставить часть в начало слова ${w.wordBasis}`}
                  >
                    ___
                  </button>
                  <button
                    type="button"
                    onClick={() => clearRow(rowIdx)}
                    disabled={lockedCorrect[rowIdx] || isValidating || readyToProceed}
                    style={mergedStyle(rowIdx)}
                  >
                    {w.wordBasis + row.right.part}
                  </button>
                </div>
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
                  onClick={() => onSlotClick(rowIdx, "left")}
                  disabled={readyToProceed || isValidating || selectedBankIdx === null}
                  style={gapStyle(selectedBankIdx !== null)}
                  aria-label={`Вставить часть в начало слова ${w.wordBasis}`}
                >
                  ___
                </button>
                <span
                  style={{
                    fontWeight: 400,
                    fontSize: 18,
                    color: "#0f172a",
                    minWidth: 24,
                    textAlign: "center",
                  }}
                >
                  {w.wordBasis}
                </span>
                <button
                  type="button"
                  onClick={() => onSlotClick(rowIdx, "right")}
                  disabled={readyToProceed || isValidating || selectedBankIdx === null}
                  style={gapStyle(selectedBankIdx !== null)}
                  aria-label={`Вставить часть в конец слова ${w.wordBasis}`}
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
