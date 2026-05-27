/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { phraseTasks, type PhraseTask } from "./tasks-data";

type Outcome = "correct" | "incorrect";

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

/**
 * Determines which bank slots should be visible.
 * Hides a slot if the word it represents has already been placed
 * (tracks duplicates by rank among same-value entries).
 */
function isBankSlotVisible(words: string[], filled: Array<string | null>, wIdx: number) {
  const w = words[wIdx]!;
  const rankAmongSame = words.filter((x, j) => j < wIdx && x === w).length;
  const usedCount = filled.filter((f) => f === w).length;
  return rankAmongSame >= usedCount;
}

export default function Test65Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const task: PhraseTask = phraseTasks[taskIndex]!;
  const n = task.phrases.length;

  const bankWords = useMemo(() => task.phrases.map((p) => p.value), [task]);
  const shuffledBank = useMemo(() => shuffle([...bankWords]), [taskIndex]);

  // filled[i] = value placed in slot i (or null)
  const [filled, setFilled] = useState<Array<string | null>>(() => new Array(n).fill(null));
  // locked green after first round correct, stays forever
  const [lockedCorrect, setLockedCorrect] = useState<boolean[]>(() => new Array(n).fill(false));
  // locked red after second round – stays on screen but counts as wrong
  const [lockedWrong, setLockedWrong] = useState<boolean[]>(() => new Array(n).fill(false));
  // current validation state per slot (true=green, false=red, null=neutral)
  const [validation, setValidation] = useState<Array<boolean | null>>(() => new Array(n).fill(null));

  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);

  // after first round we are in "second chance" mode
  const [secondRound, setSecondRound] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | null>(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});
  const skipAutoValidateRef = useRef(false);

  // Timer
  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const isLastTask = taskIndex >= phraseTasks.length - 1;

  // Reset state when task changes
  useEffect(() => {
    const size = task.phrases.length;
    skipAutoValidateRef.current = true;
    setFilled(new Array(size).fill(null));
    setLockedCorrect(new Array(size).fill(false));
    setLockedWrong(new Array(size).fill(false));
    setValidation(new Array(size).fill(null));
    setSelectedWord(null);
    setSelectedSlot(null);
    setSecondRound(false);
    setIsValidating(false);
    setReadyToProceed(false);
    setFeedback(null);
  }, [taskIndex, task.phrases.length]);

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

  const allFilled = useMemo(
    () => filled.length === n && filled.every((v, i) => v !== null || lockedCorrect[i] || lockedWrong[i]),
    [filled, lockedCorrect, lockedWrong, n],
  );

  const validate = () => {
    if (!allFilled || isValidating || readyToProceed) return;
    setIsValidating(true);

    const norm = (s: string | null) => String(s ?? "").trim().toLowerCase();
    const results: boolean[] = task.phrases.map((p, i) => {
      if (lockedCorrect[i] || lockedWrong[i]) return lockedCorrect[i];
      return norm(filled[i]) === norm(p.value);
    });

    if (!secondRound) {
      // First round: register stats
      for (let i = 0; i < n; i++) {
        if (lockedCorrect[i] || lockedWrong[i]) continue;
        registerFirst(blankKey(task.id, i), results[i]!);
      }
    }

    setValidation(results);
    const allCorrect = results.every(Boolean);

    if (allCorrect) {
      const newLocked = results.map(() => true);
      setLockedCorrect(newLocked);
      setFeedback("correct");
      window.setTimeout(() => setFeedback(null), 900);
      window.setTimeout(() => {
        setIsValidating(false);
        setReadyToProceed(true);
      }, 400);
      return;
    }

    if (!secondRound) {
      // After first round: keep correct locked, return incorrect to bank
      window.setTimeout(() => {
        const nextLocked = lockedCorrect.map((lc, i) => lc || results[i]!);
        const nextFilled: Array<string | null> = filled.map((v, i) => (results[i] ? v : null));
        setLockedCorrect(nextLocked);
        setFilled(nextFilled);
        setValidation(nextLocked.map((lc) => (lc ? true : null)));
        setSelectedWord(null);
        setSelectedSlot(null);
        setSecondRound(true);
        setIsValidating(false);
      }, 1000);
      return;
    }

    // Second round: lock everything (correct green, incorrect red), finish task
    window.setTimeout(() => {
      const nextLocked = results.map((r, i) => lockedCorrect[i] || r);
      const nextWrong = results.map((r, i) => {
        if (lockedCorrect[i]) return false;
        return !r;
      });
      setLockedCorrect(nextLocked);
      setLockedWrong(nextWrong);
      setReadyToProceed(true);
      setIsValidating(false);
    }, 1000);
  };

  // Auto-validate when all slots are filled
  useEffect(() => {
    if (skipAutoValidateRef.current) {
      const allEmpty = filled.every((v) => v === null);
      if (allEmpty) skipAutoValidateRef.current = false;
      return;
    }
    if (!allFilled) return;
    if (isValidating || readyToProceed) return;
    validate();
  }, [allFilled, isValidating, readyToProceed, filled, taskIndex, secondRound]);

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setTaskIndex((i) => i + 1);
  };

  // --- interaction ---

  const onBankWordClick = (w: string) => {
    if (readyToProceed || isValidating) return;
    if (selectedSlot !== null) {
      const idx = selectedSlot;
      if (lockedCorrect[idx] || lockedWrong[idx]) return;
      setFilled((prev) => { const next = [...prev]; next[idx] = w; return next; });
      setSelectedWord(null);
      setSelectedSlot(null);
      return;
    }
    setSelectedWord((prev) => (prev === w ? null : w));
  };

  const onSlotClick = (idx: number) => {
    if (readyToProceed || isValidating) return;
    if (lockedCorrect[idx] || lockedWrong[idx]) return;

    if (selectedWord !== null) {
      setFilled((prev) => { const next = [...prev]; next[idx] = selectedWord; return next; });
      setSelectedWord(null);
      setSelectedSlot(null);
      return;
    }

    if (filled[idx] !== null) {
      // Click filled slot to clear it (return to bank)
      setFilled((prev) => { const next = [...prev]; next[idx] = null; return next; });
      setSelectedSlot(null);
      return;
    }

    setSelectedSlot((prev) => (prev === idx ? null : idx));
  };

  const fillCorrect = () => {
    if (readyToProceed || isValidating) return;
    setFilled(task.phrases.map((p, i) => (lockedCorrect[i] || lockedWrong[i] ? filled[i] : p.value)));
    setSelectedWord(null);
    setSelectedSlot(null);
    setValidation(new Array(n).fill(null));
  };

  const fillRandom = () => {
    if (readyToProceed || isValidating) return;
    const freeSlots = task.phrases.map((_, i) => i).filter((i) => !lockedCorrect[i] && !lockedWrong[i]);
    const pool = shuffle(task.phrases.map((p) => p.value));
    const next = [...filled];
    freeSlots.forEach((idx, j) => { next[idx] = pool[j % pool.length] ?? null; });
    setFilled(next);
    setSelectedWord(null);
    setSelectedSlot(null);
    setValidation(new Array(n).fill(null));
  };

  useTestDebugShortcuts({
    disabled: isValidating || readyToProceed,
    onFillRandom: fillRandom,
    onFillCorrect: fillCorrect,
    allowWhenTyping: true,
  });
  useTestAutoRun({
    totalSteps: phraseTasks.length,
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

  // --- styles ---

  const cellBase: CSSProperties = {
    padding: "12px 14px",
    borderRadius: 14,
    fontWeight: 700,
    fontSize: 14,
    textTransform: "uppercase",
    border: "1px solid #e5e7eb",
    background: "#ffffff",
    color: "#0f172a",
    minHeight: 48,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div style={{ padding: 24, maxWidth: 900, margin: "0 auto" }}>

        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={taskIndex}
              onChange={(e) => setTaskIndex(Math.max(0, Math.min(phraseTasks.length - 1, Number(e.target.value))))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isValidating || readyToProceed}
            >
              {phraseTasks.map((t, idx) => (
                <option key={t.id} value={idx}>Задание {t.id}</option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {phraseTasks.length}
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

        {/* Heading */}
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 20, fontWeight: 500, color: "#0f172a" }}>
            Соедините выражения противоположные по смыслу (значению)
          </div>
        </div>

        {/* Word bank */}
        <div
          style={{
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            padding: "12px 16px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            marginBottom: 16,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            justifyContent: "center",
            minHeight: 56,
          }}
        >
          {shuffledBank.map((w, wIdx) => {
            if (!isBankSlotVisible(shuffledBank, filled, wIdx)) return null;
            const active = selectedWord === w;
            const anySlotSelected = selectedSlot !== null;
            return (
              <button
                key={`${w}-${wIdx}`}
                type="button"
                onClick={() => onBankWordClick(w)}
                disabled={isValidating || readyToProceed}
                style={{
                  padding: "10px 16px",
                  borderRadius: 14,
                  border: active || anySlotSelected ? "2px solid #00CED1" : "2px solid #e5e7eb",
                  background: active ? "#e6fffe" : "#ffffff",
                  fontWeight: 700,
                  fontSize: 14,
                  textTransform: "uppercase",
                  cursor: isValidating || readyToProceed ? "default" : "pointer",
                  color: "#0f172a",
                  whiteSpace: "nowrap",
                }}
              >
                {w}
              </button>
            );
          })}
        </div>

        {/* Column headers */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 6 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#64748b", textAlign: "center" }}>Выражения</div>
          <div style={{ fontWeight: 700, fontSize: 13, color: "#64748b", textAlign: "center" }}>Значения</div>
        </div>

        {/* Rows */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {task.phrases.map((row, idx) => {
            const val = filled[idx];
            const lc = lockedCorrect[idx];
            const lw = lockedWrong[idx];
            const v = validation[idx];
            const isGreen = v === true || lc;
            const isRed = (v === false && !lc) || lw;
            const slotFocused = selectedSlot === idx;
            const canPlace = selectedWord !== null && !lc && !lw;

            let slotBorder = "2px solid #bfdbfe";
            let slotBg = "#dbeafe";
            if (isGreen) { slotBorder = "2px solid #10b981"; slotBg = "#ecfdf5"; }
            else if (isRed) { slotBorder = "2px solid #ef4444"; slotBg = "#fef2f2"; }
            else if (slotFocused || canPlace) { slotBorder = "2px solid #00CED1"; slotBg = "#e6fffe"; }

            return (
              <div
                key={row.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  background: "#ffffff",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  overflow: "hidden",
                }}
              >
                {/* Phrase cell */}
                <div
                  style={{
                    padding: "14px 20px",
                    fontWeight: 700,
                    fontSize: 14,
                    textTransform: "uppercase",
                    color: "#0f172a",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                  }}
                >
                  {row.phrase}
                </div>

                {/* Value slot */}
                <div style={{ padding: "8px 12px", display: "flex", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => onSlotClick(idx)}
                    disabled={isValidating || (lc && !lw) || readyToProceed}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: slotBorder,
                      background: slotBg,
                      fontWeight: 700,
                      fontSize: 14,
                      textTransform: "uppercase",
                      color: isGreen ? "#065f46" : isRed ? "#991b1b" : "#0f172a",
                      cursor: isValidating || lc || readyToProceed ? "default" : "pointer",
                      transition: "border-color 0.15s, background 0.15s",
                      textAlign: "center",
                      minHeight: 44,
                    }}
                  >
                    {val ?? ""}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Next / Finish */}
        {readyToProceed && !isLastTask && (
          <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={handleNextTask}
              className="transition-[filter] hover:brightness-95 active:brightness-90"
              style={{
                height: 50, minWidth: 240, padding: "0 28px",
                borderRadius: 999, background: "#10b981",
                color: "#ffffff", fontWeight: 400, fontSize: 24,
                lineHeight: 1, border: "0", cursor: "pointer",
              }}
            >
              Дальше &gt;
            </button>
          </div>
        )}

        {readyToProceed && isLastTask && (
          <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={finishTest}
              className="transition-[filter] hover:brightness-95 active:brightness-90"
              style={{
                height: 50, minWidth: 240, padding: "0 28px",
                borderRadius: 999, background: "#10b981",
                color: "#ffffff", fontWeight: 400, fontSize: 24,
                lineHeight: 1, border: "0", cursor: "pointer",
              }}
            >
              Завершить
            </button>
          </div>
        )}
      </div>

      {/* All-correct flash */}
      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      )}
    </div>
  );
}
