/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { exercises, type ActionExercise } from "./tasks-data";

type Outcome = "correct" | "incorrect";

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function normalizeWord(s: string) {
  return String(s ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKC");
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function slotKey(cardIdx: number, slotIdx: number) {
  return `${cardIdx}-${slotIdx}`;
}

function collectBankWords(task: ActionExercise) {
  return task.cards.flatMap((c) => c.answers);
}

type BankSlot = { word: string; inBank: boolean };
type PlacedEntry = { word: string; bankIdx: number };

function initBankSlots(task: ActionExercise): BankSlot[] {
  return shuffle(collectBankWords(task).map((word) => ({ word, inBank: true })));
}

export default function Test56Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const exercise = exercises[taskIndex]!;

  const [selectedBankIdx, setSelectedBankIdx] = useState<number | null>(null);
  const [bankSlots, setBankSlots] = useState<BankSlot[]>([]);
  const [placed, setPlaced] = useState<Record<string, PlacedEntry>>({});
  const [statuses, setStatuses] = useState<Record<string, Outcome>>({});
  const [isChecking, setIsChecking] = useState(false);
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
  const wrongTimerRef = useRef<number | null>(null);

  const resetTask = () => {
    if (wrongTimerRef.current) {
      clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setReadyToProceed(false);
    setFeedback(null);
    setSelectedBankIdx(null);
    setIsChecking(false);
    setPlaced({});
    setStatuses({});
    setBankSlots(initBankSlots(exercise));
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

  useEffect(
    () => () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    },
    [],
  );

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

  const isTaskComplete = useMemo(() => {
    return exercise.cards.every((card, cardIdx) =>
      card.answers.every((_, slotIdx) => statuses[slotKey(cardIdx, slotIdx)] === "correct"),
    );
  }, [exercise.cards, statuses]);

  useEffect(() => {
    if (!isTaskComplete || readyToProceed) return;
    setFeedback("correct");
    const t = window.setTimeout(() => {
      setFeedback(null);
      setReadyToProceed(true);
    }, 900);
    return () => clearTimeout(t);
  }, [isTaskComplete, readyToProceed, taskIndex]);

  const onPickWord = (bankIdx: number) => {
    if (readyToProceed || isChecking) return;
    if (!bankSlots[bankIdx]?.inBank) return;
    setSelectedBankIdx((prev) => (prev === bankIdx ? null : bankIdx));
  };

  const returnWordToBank = (bankIdx: number) => {
    setBankSlots((prev) =>
      prev.map((slot, i) => (i === bankIdx ? { ...slot, inBank: true } : slot)),
    );
  };

  const takeWordFromBank = (bankIdx: number) => {
    setBankSlots((prev) =>
      prev.map((slot, i) => (i === bankIdx ? { ...slot, inBank: false } : slot)),
    );
  };

  const onSlotClick = (cardIdx: number, slotIdx: number) => {
    if (readyToProceed || isChecking) return;
    const key = slotKey(cardIdx, slotIdx);
    const card = exercise.cards[cardIdx];
    if (!card) return;

    const existing = placed[key];
    if (existing) {
      if (statuses[key] === "correct") return;
      setPlaced((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setStatuses((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      returnWordToBank(existing.bankIdx);
      return;
    }

    if (selectedBankIdx === null) return;
    const bankIdx = selectedBankIdx;
    const word = bankSlots[bankIdx]?.word;
    if (!word) return;

    const ok = card.answers.some((a) => normalizeWord(a) === normalizeWord(word));
    registerFirst(`${exercise.id}:${key}`, ok);
    takeWordFromBank(bankIdx);
    setSelectedBankIdx(null);

    if (ok) {
      setPlaced((prev) => ({ ...prev, [key]: { word, bankIdx } }));
      setStatuses((prev) => ({ ...prev, [key]: "correct" }));
      return;
    }

    setIsChecking(true);
    setPlaced((prev) => ({ ...prev, [key]: { word, bankIdx } }));
    setStatuses((prev) => ({ ...prev, [key]: "incorrect" }));

    if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    wrongTimerRef.current = window.setTimeout(() => {
      setPlaced((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setStatuses((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      returnWordToBank(bankIdx);
      setIsChecking(false);
      wrongTimerRef.current = null;
    }, 750);
  };

  const slotStyle = (cardIdx: number, slotIdx: number): CSSProperties => {
    const key = slotKey(cardIdx, slotIdx);
    const st = statuses[key];
    const base: CSSProperties = {
      width: "100%",
      minHeight: 44,
      boxSizing: "border-box",
      borderRadius: 10,
      border: "1px solid #c7d2fe",
      background: "#e0f2fe",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "8px 12px",
      cursor: readyToProceed || isChecking ? "default" : "pointer",
      fontSize: 18,
      fontWeight: 400,
      color: "#0f172a",
      userSelect: "none",
      transition: "all 0.15s ease",
      lineHeight: 1.2,
      textAlign: "center",
      wordBreak: "break-word",
    };
    if (st === "correct") {
      return { ...base, border: "1px solid #DBDBDB", background: "#BDFBDE" };
    }
    if (st === "incorrect") {
      return { ...base, border: "1px solid #DBDBDB", background: "#FFD6D6" };
    }
    if (placed[key]) {
      return { ...base, border: "2px solid #00CED1", background: "#e6fffe" };
    }
    return base;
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

  const isLastTask = taskIndex >= exercises.length - 1;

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
                setTaskIndex(Math.max(0, Math.min(exercises.length - 1, Number(e.target.value))))
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isChecking || readyToProceed}
            >
              {exercises.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {exercise.id} из {exercises.length}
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
              disabled={isChecking}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Распределите слова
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
            minHeight: 56,
          }}
        >
          {bankSlots.map((slot, bankIdx) => {
            const active = selectedBankIdx === bankIdx;
            return (
              <button
                key={bankIdx}
                type="button"
                onClick={() => onPickWord(bankIdx)}
                disabled={!slot.inBank || isChecking || readyToProceed}
                style={{
                  padding: "10px 14px",
                  borderRadius: 14,
                  border: active ? "2px solid #00CED1" : "2px solid #e5e7eb",
                  background: active ? "#e6fffe" : "#f8fafc",
                  fontWeight: 400,
                  fontSize: 18,
                  cursor:
                    !slot.inBank || isChecking || readyToProceed ? "default" : "pointer",
                  transition: "all 0.15s ease",
                  visibility: slot.inBank ? "visible" : "hidden",
                  pointerEvents: slot.inBank ? "auto" : "none",
                }}
                aria-hidden={!slot.inBank}
              >
                {slot.word}
              </button>
            );
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20 }}>
          {exercise.cards.map((card, cardIdx) => {
            const cardHasError = card.answers.some(
              (_, slotIdx) => statuses[slotKey(cardIdx, slotIdx)] === "incorrect",
            );
            const cardAllCorrect = card.answers.every(
              (_, slotIdx) => statuses[slotKey(cardIdx, slotIdx)] === "correct",
            );

            return (
              <div
                key={card.id}
                style={{
                  borderRadius: 18,
                  border: cardAllCorrect
                    ? "1px solid #10B981"
                    : cardHasError
                      ? "1px solid #FF0000"
                      : "1px solid #e5e7eb",
                  background: cardAllCorrect ? "#ECFDF5" : cardHasError ? "#FFEEEE" : "#ffffff",
                  padding: 20,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                }}
              >
                <div style={{ display: "flex", flexDirection: "row", alignItems: "stretch", gap: 16 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "0 0 auto",
                    }}
                  >
                    <div
                      style={{
                        padding: "10px 16px",
                        borderRadius: 10,
                        border: "1px solid #e5e7eb",
                        background: "#f3f4f6",
                        fontWeight: 400,
                        fontSize: 18,
                        color: "#0f172a",
                        textAlign: "center",
                        minWidth: 100,
                        lineHeight: 1.2,
                      }}
                    >
                      {card.word}
                    </div>
                  </div>

                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {card.answers.map((_, slotIdx) => {
                      const key = slotKey(cardIdx, slotIdx);
                      const entry = placed[key];
                      return (
                        <div
                          key={key}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSlotClick(cardIdx, slotIdx)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSlotClick(cardIdx, slotIdx);
                            }
                          }}
                          style={slotStyle(cardIdx, slotIdx)}
                        >
                          {entry?.word ?? null}
                        </div>
                      );
                    })}
                  </div>
                </div>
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
