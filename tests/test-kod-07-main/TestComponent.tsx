/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { exercises, type Exercise } from "./exercises-data";

type SlotIndex = 0 | 1;
type Outcome = "correct" | "incorrect";

type Placed = {
  word: string;
  verbIndex: number;
  slotIndex: SlotIndex;
  status: Outcome | "pending";
};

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
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

/** Отображение слова строчными (данные и состояние могут быть с заглавной). */
function displayWordLower(word: string) {
  return String(word ?? "").toLowerCase();
}

export default function TestKod07Main({ config, onComplete }: TestComponentProps) {
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  /** Все слоты верны; ждём «Дальше» / «Завершить». */
  const [readyToProceed, setReadyToProceed] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  // One slot = one final outcome based on the FIRST evaluation.
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});

  const exercise: Exercise = exercises[currentExerciseIndex]!;
  const words = useMemo(() => shuffle(exercise.allWords), [exercise.id]);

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

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useLayoutEffect(() => {
    // Сброс до отрисовки, чтобы не сработала автопроверка со слотами прошлого задания
    setPlaced([]);
    setSelectedWord(null);
    setAttempt(0);
    setIsChecking(false);
    setReadyToProceed(false);
  }, [currentExerciseIndex]);

  const isLastTask = currentExerciseIndex >= exercises.length - 1;

  const slotKey = (exerciseId: number, verbIndex: number, slotIndex: SlotIndex) =>
    `${exerciseId}:${verbIndex}:${slotIndex}`;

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

  const isSlotFilled = (verbIndex: number, slotIndex: SlotIndex) =>
    placed.some((p) => p.verbIndex === verbIndex && p.slotIndex === slotIndex);

  const allSlotsFilled = useMemo(() => {
    return exercise.verbs.every((_, vi) => [0, 1].every((si) => isSlotFilled(vi, si as SlotIndex)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed, exercise.id]);

  const availableWords = useMemo(() => {
    const used = new Set(placed.map((p) => p.word));
    return words.filter((w) => !used.has(w));
  }, [words, placed]);

  const placeIntoSlot = (verbIndex: number, slotIndex: SlotIndex) => {
    if (!selectedWord || isChecking || readyToProceed) return;
    if (isSlotFilled(verbIndex, slotIndex)) return;

    setPlaced((prev) => [...prev, { word: selectedWord, verbIndex, slotIndex, status: "pending" }]);
    setSelectedWord(null);
  };

  const removePlaced = (verbIndex: number, slotIndex: SlotIndex) => {
    if (isChecking || readyToProceed) return;
    setPlaced((prev) => prev.filter((p) => !(p.verbIndex === verbIndex && p.slotIndex === slotIndex)));
  };

  const check = () => {
    if (isChecking || readyToProceed) return;
    if (!allSlotsFilled) return;
    setIsChecking(true);

    const normalize = (s: string) => String(s ?? "").trim().toLowerCase();
    const checked = placed.map((p) => {
      const correctPair = exercise.verbs[p.verbIndex]!.correctWords;
      const wordNorm = normalize(p.word);
      const isCorrect = correctPair.some((c) => normalize(c) === wordNorm);
      registerFirst(slotKey(exercise.id, p.verbIndex, p.slotIndex), isCorrect);
      return { ...p, status: isCorrect ? ("correct" as const) : ("incorrect" as const) };
    });
    setPlaced(checked);

    const allCorrect =
      checked.length === exercise.verbs.length * 2 &&
      checked.every((p) => p.status === "correct");

    if (allCorrect) {
      window.setTimeout(() => {
        setIsChecking(false);
        setReadyToProceed(true);
      }, 1000);
      return;
    }

    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);

    // retry flow: keep correct, clear incorrect; no new stats on retries
    window.setTimeout(() => {
      if (nextAttempt >= 3) {
        // После 3-й попытки не очищаем слоты: все слова остаются с результатами проверки
        setPlaced(checked);
        setIsChecking(false);
        setSelectedWord(null);
        return;
      }

      setPlaced((prev) => prev.filter((p) => p.status === "correct"));
      setIsChecking(false);
      setSelectedWord(null);
    }, 1000);
  };

  useEffect(() => {
    if (!allSlotsFilled || isChecking || readyToProceed) return;
    // Есть непроверенные слова (новые в пустые слоты); уже верные остаются со status "correct"
    if (!placed.some((p) => p.status === "pending")) return;
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSlotsFilled, isChecking, readyToProceed, placed, exercise.id, currentExerciseIndex]);

  const handleNextExercise = () => {
    if (!readyToProceed || isLastTask) return;
    setCurrentExerciseIndex((i) => i + 1);
  };

  const handleFinishAfterSuccess = () => {
    if (!readyToProceed || !isLastTask) return;
    finishTest();
  };

  // dev shortcuts
  const fillCorrect = () => {
    if (isChecking || readyToProceed) return;
    const next: Placed[] = [];
    for (let vi = 0; vi < exercise.verbs.length; vi++) {
      const [a, b] = exercise.verbs[vi]!.correctWords;
      next.push({ word: a, verbIndex: vi, slotIndex: 0, status: "pending" });
      next.push({ word: b, verbIndex: vi, slotIndex: 1, status: "pending" });
    }
    setPlaced(next);
    setSelectedWord(null);
  };

  const fillRandom = () => {
    if (isChecking || readyToProceed) return;
    const pool = shuffle(exercise.allWords);
    const next: Placed[] = [];
    let idx = 0;
    for (let vi = 0; vi < exercise.verbs.length; vi++) {
      next.push({ word: pool[idx++] ?? "", verbIndex: vi, slotIndex: 0, status: "pending" });
      next.push({ word: pool[idx++] ?? "", verbIndex: vi, slotIndex: 1, status: "pending" });
    }
    setPlaced(next.filter((p) => p.word));
    setSelectedWord(null);
  };

  useTestDebugShortcuts({
    disabled: isChecking || readyToProceed,
    onFillRandom: fillRandom,
    onFillCorrect: fillCorrect,
    allowWhenTyping: true,
  });
  useTestAutoRun({
    totalSteps: exercises.length,
    fillRandom,
    fillCorrect,
    submitCurrent: () => {
      if (readyToProceed) {
        if (currentExerciseIndex < exercises.length - 1) {
          setCurrentExerciseIndex((i) => i + 1);
          setReadyToProceed(false);
        } else {
          finishTest();
        }
        return;
      }
      check();
    },
    disabled: isChecking,
  });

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
              value={currentExerciseIndex}
              onChange={(e) =>
                setCurrentExerciseIndex(
                  Math.max(0, Math.min(exercises.length - 1, Number(e.target.value))),
                )
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isChecking || readyToProceed}
            >
              {exercises.map((_, idx) => (
                <option key={idx} value={idx}>
                  Задание {idx + 1}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {currentExerciseIndex + 1} из {exercises.length}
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
              disabled={isChecking || readyToProceed}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Составьте словосочетания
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
        {availableWords.map((w) => {
          const active = selectedWord === w;
          return (
            <button
              key={w}
              type="button"
              onClick={() => setSelectedWord((prev) => (prev === w ? null : w))}
              disabled={isChecking || readyToProceed}
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                border: active ? "1px solid #9CA3AF" : "1px solid #D1D5DB",
                background: "#F8F9FA",
                fontWeight: 500,
                fontSize: 16,
                cursor: isChecking || readyToProceed ? "default" : "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {displayWordLower(w)}
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        {exercise.verbs.map((v, vi) => {
          const slot0 = placed.find((p) => p.verbIndex === vi && p.slotIndex === 0) ?? null;
          const slot1 = placed.find((p) => p.verbIndex === vi && p.slotIndex === 1) ?? null;

          const cardShellStyle = (): CSSProperties => {
            const base: CSSProperties = {
              borderRadius: 16,
              padding: 16,
              boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
              display: "flex",
              flexDirection: "row",
              alignItems: "stretch",
              gap: 16,
              minHeight: 160,
            };
            if (slot0?.status === "incorrect" || slot1?.status === "incorrect") {
              return { ...base, border: "1px solid #FF0000", background: "#FFEEEE" };
            }
            if (slot0?.status === "correct" && slot1?.status === "correct") {
              return { ...base, border: "1px solid #10B981", background: "#ECFDF5" };
            }
            return { ...base, border: "1px solid #e5e7eb", background: "#ffffff" };
          };

          const slotStyle = (slot: Placed | null): CSSProperties => {
            const base: CSSProperties = {
              minHeight: 48,
              borderRadius: 10,
              border: "1px solid #D1D5DB",
              background: "#F8F9FA",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "8px 12px",
              cursor: isChecking || readyToProceed ? "default" : "pointer",
              fontWeight: 500,
              fontSize: 16,
              color: "#0f172a",
              userSelect: "none",
              transition: "all 0.15s ease",
              lineHeight: 1.2,
              textAlign: "center",
            };
            if (slot?.status === "correct") {
              return { ...base, border: "1px solid #DBDBDB", background: "#BDFBDE", fontWeight: 500 };
            }
            if (slot?.status === "incorrect") {
              return { ...base, border: "1px solid #DBDBDB", background: "#FFD6D6", fontWeight: 500 };
            }
            return base;
          };

          const verbBoxStyle: CSSProperties = {
            flex: "0 0 50%",
            width: "50%",
            maxWidth: "50%",
            boxSizing: "border-box",
            height: "30%",
            minHeight: 44,
            alignSelf: "center",
            borderRadius: 12,
            border: "1px solid #c7d2fe",
            background: "#e0f2fe",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "8px 10px",
            fontWeight: 400,
            fontSize: 14,
            lineHeight: 1.25,
            color: "#0f172a",
            textAlign: "center",
            textTransform: "uppercase",
            overflow: "hidden",
          };

          return (
            <div key={vi} style={cardShellStyle()}>
              <div style={verbBoxStyle}>{v.verb}</div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  justifyContent: "center",
                }}
              >
                <div
                  onClick={() => (slot0 ? removePlaced(vi, 0) : placeIntoSlot(vi, 0))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      slot0 ? removePlaced(vi, 0) : placeIntoSlot(vi, 0);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  style={slotStyle(slot0)}
                >
                  {displayWordLower(slot0?.word ?? "")}
                </div>
                <div
                  onClick={() => (slot1 ? removePlaced(vi, 1) : placeIntoSlot(vi, 1))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      slot1 ? removePlaced(vi, 1) : placeIntoSlot(vi, 1);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  style={slotStyle(slot1)}
                >
                  {displayWordLower(slot1?.word ?? "")}
                </div>
              </div>
            </div>
          );
        })}
      </div>

        {readyToProceed && !isLastTask && (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={handleNextExercise}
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
              onClick={handleFinishAfterSuccess}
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
    </div>
  );
}

