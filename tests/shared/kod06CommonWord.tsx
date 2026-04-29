/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps, TestResult } from "./TestInterface";
import { useTestDebugShortcuts } from "./useTestDebugShortcuts";
import { useTestAutoRun } from "./useTestAutoRun";

export type Kod06Exercise = {
  id: number;
  availableWords: string[];
  columns: Array<{
    answer: string;
    words: string[];
  }>;
};

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Нормализация для сравнения ответа: trim, нижний регистр, NFKC (одинаковые символы). */
function normalizeAnswer(s: string): string {
  return String(s ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKC");
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

type Outcome = "correct" | "incorrect";

export function createKod06CommonWordTestComponent(opts: {
  title: string;
  subtitle?: string;
  exercises: Kod06Exercise[];
  /**
   * "stacked" — слева слова столбиком, справа светлая зона ответа (макет).
   * "inline" — одна строка «a • b • c» (по умолчанию).
   */
  wordLabelsLayout?: "inline" | "stacked";
  /**
   * "test02" — `min-h-screen` + `bg-gray-50` и шапка как в test-02.
   * "default" — только `padding` / `maxWidth` (по умолчанию).
   */
  shellStyle?: "default" | "test02";
  /** Спецтема для stacked-карточек (точечно для test-code-dei). */
  stackedCardTheme?: "default" | "dei";
}) {
  const {
    title,
    subtitle,
    exercises,
    wordLabelsLayout = "inline",
    shellStyle = "default",
    stackedCardTheme = "default",
  } = opts;

  return function Kod06CommonWordTest({ config, onComplete }: TestComponentProps) {
    const manualProgress = shellStyle === "test02";

    const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
    const [selectedWord, setSelectedWord] = useState<string | null>(null);
    const [availableWords, setAvailableWords] = useState<string[]>(() =>
      shuffle(exercises[0]?.availableWords ?? []),
    );

    const [placed, setPlaced] = useState<Array<string | null>>([null, null, null]);
    const [statuses, setStatuses] = useState<Array<Outcome | null>>([
      null,
      null,
      null,
    ]);
    const [attempt, setAttempt] = useState(0);
    const [isChecking, setIsChecking] = useState(false);
    /** Все три ответа верны; ждём «Дальше >» / «Завершить» (только при manualProgress). */
    const [readyToProceed, setReadyToProceed] = useState(false);
    /** Попап «всё верно» как в test-02-main (manualProgress). */
    const [feedback, setFeedback] = useState<"correct" | null>(null);

    const [correctCount, setCorrectCount] = useState(0);
    const [incorrectCount, setIncorrectCount] = useState(0);
    const [elapsedMs, setElapsedMs] = useState(0);
    const correctCountRef = useRef(0);
    const incorrectCountRef = useRef(0);

    const startedAtIsoRef = useRef<string>("");
    const elapsedMsRef = useRef(0);
    const completedRef = useRef(false);

    // One slot = one outcome (first evaluation only), like test-01 / test-02.
    const firstOutcomeByFieldRef = useRef<Record<string, Outcome>>({});
    // Avoid running check during reset; clear only when placed is actually empty (like test-01).
    const skipAutoCheckRef = useRef(false);

    const exercise = exercises[currentExerciseIndex]!;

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
      skipAutoCheckRef.current = true;
      setReadyToProceed(false);
      setFeedback(null);
      setSelectedWord(null);
      setAttempt(0);
      setIsChecking(false);
      setPlaced([null, null, null]);
      setStatuses([null, null, null]);
      setAvailableWords(shuffle(exercise.availableWords ?? []));
    }, [currentExerciseIndex]);

    const isLastTask = currentExerciseIndex >= exercises.length - 1;

    const fieldKey = (exerciseId: number, columnIndex: number) =>
      `${exerciseId}:${columnIndex}`;

    const registerFirstOutcome = (key: string, isCorrect: boolean) => {
      if (firstOutcomeByFieldRef.current[key]) return;
      firstOutcomeByFieldRef.current[key] = isCorrect ? "correct" : "incorrect";
      if (isCorrect) {
        correctCountRef.current += 1;
        setCorrectCount(correctCountRef.current);
      } else {
        incorrectCountRef.current += 1;
        setIncorrectCount(incorrectCountRef.current);
      }
    };

    const canCheck = useMemo(
      () => placed.every((v) => typeof v === "string" && v.length > 0),
      [placed],
    );

    // Check first, then (in timeouts) clear — same order as test-01 handleCheck.
    const handleCheck = () => {
      if (isChecking) return;
      if (manualProgress && readyToProceed) return;
      if (!placed[0] || !placed[1] || !placed[2]) return;

      setIsChecking(true);

      // 1) Compute correctness from current placed; register FIRST outcome per column only.
      const nextStatuses: Array<Outcome> = exercise.columns.map((col, idx) => {
        const w = String(placed[idx] ?? "").trim();
        const expected = String(col.answer ?? "").trim();
        const isCorrect = normalizeAnswer(w) === normalizeAnswer(expected);
        registerFirstOutcome(fieldKey(exercise.id, idx), isCorrect);
        return isCorrect ? "correct" : "incorrect";
      });

      // 2) Show result; only after that we clear in timeouts below.
      setStatuses(nextStatuses);

      const allCorrect = nextStatuses.every((s) => s === "correct");

      if (allCorrect) {
        if (manualProgress) {
          setFeedback("correct");
          window.setTimeout(() => setFeedback(null), 900);
        }
        window.setTimeout(() => {
          setIsChecking(false);
          if (manualProgress) {
            setReadyToProceed(true);
            return;
          }
          if (currentExerciseIndex < exercises.length - 1) {
            setCurrentExerciseIndex((i) => i + 1);
            return;
          }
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
        }, 1000);
        return;
      }

      const nextAttempt = attempt + 1;
      setAttempt(nextAttempt);

      if (nextAttempt === 1) {
        window.setTimeout(() => {
          setPlaced([null, null, null]);
          setStatuses([null, null, null]);
          setSelectedWord(null);
          setAvailableWords(shuffle(exercise.availableWords ?? []));
          setIsChecking(false);
        }, 1000);
        return;
      }

      if (nextAttempt === 2) {
        window.setTimeout(() => {
          const keep: Array<string | null> = [null, null, null];
          const returned: string[] = [];
          for (let i = 0; i < 3; i++) {
            const st = nextStatuses[i];
            const w = placed[i];
            if (st === "correct") keep[i] = w;
            else if (w) returned.push(w);
          }
          setPlaced(keep);
          setStatuses([null, null, null]);
          setSelectedWord(null);
          setAvailableWords((prev) => shuffle([...prev, ...returned]));
          setIsChecking(false);
        }, 1000);
        return;
      }

      window.setTimeout(() => {
        const keep: Array<string | null> = [null, null, null];
        const needed: string[] = [];
        for (let i = 0; i < 3; i++) {
          const st = nextStatuses[i];
          const w = placed[i];
          if (st === "correct") keep[i] = w;
          else {
            const ans = exercise.columns[i]?.answer ?? "";
            needed.push(ans);
          }
        }
        setPlaced(keep);
        setStatuses([null, null, null]);
        setSelectedWord(null);
        setAvailableWords(shuffle(needed));
        setIsChecking(false);
      }, 1000);
    };

    const handleNextExercise = () => {
      if (!manualProgress) return;
      if (!readyToProceed) return;
      if (isLastTask) return;
      setCurrentExerciseIndex((i) => i + 1);
    };

    // Auto-check when all columns filled (same pattern as test-01: skip until reset applied).
    useEffect(() => {
      if (skipAutoCheckRef.current) {
        if (placed[0] === null && placed[1] === null && placed[2] === null) {
          skipAutoCheckRef.current = false;
        }
        return;
      }
      if (!canCheck) return;
      if (isChecking) return;
      if (manualProgress && readyToProceed) return;
      handleCheck();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [placed, readyToProceed]);

    const onPickWord = (w: string) => {
      if (manualProgress && readyToProceed) return;
      if (isChecking) return;
      setSelectedWord(w);
    };

    const onColumnClick = (idx: number) => {
      if (manualProgress && readyToProceed) return;
      if (isChecking) return;
      const current = placed[idx];

      // remove existing
      if (current) {
        setPlaced((prev) => {
          const next = [...prev];
          next[idx] = null;
          return next;
        });
        setAvailableWords((prev) => shuffle([...prev, current]));
        setStatuses((prev) => {
          const next = [...prev];
          next[idx] = null;
          return next;
        });
        return;
      }

      if (!selectedWord) return;

      setPlaced((prev) => {
        const next = [...prev];
        next[idx] = selectedWord;
        return next;
      });
      setAvailableWords((prev) => prev.filter((x) => x !== selectedWord));
      setSelectedWord(null);
      setStatuses((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
    };

    const fillCorrect = () => {
      if (manualProgress && readyToProceed) return;
      if (isChecking) return;
      const answers = exercise.columns.map((c) => c.answer);
      setPlaced([answers[0] ?? null, answers[1] ?? null, answers[2] ?? null]);
      setAvailableWords([]);
      setSelectedWord(null);
      setStatuses([null, null, null]);
    };

    const fillRandom = () => {
      if (manualProgress && readyToProceed) return;
      if (isChecking) return;
      const pool = shuffle(exercise.availableWords ?? []);
      setPlaced([pool[0] ?? null, pool[1] ?? null, pool[2] ?? null]);
      setAvailableWords(pool.slice(3));
      setSelectedWord(null);
      setStatuses([null, null, null]);
    };

    useTestDebugShortcuts({
      disabled: isChecking || (manualProgress && readyToProceed),
      onFillRandom: fillRandom,
      onFillCorrect: fillCorrect,
      allowWhenTyping: true,
    });
    useTestAutoRun({
      totalSteps: exercises.length,
      fillRandom,
      fillCorrect,
      submitCurrent: () => {
        if (manualProgress && readyToProceed) handleNextExercise();
        else handleCheck();
      },
      disabled: isChecking,
    });

    if (!exercise) return <div>Нет заданий</div>;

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

    const cellStyle = (idx: number): CSSProperties => {
      const st = statuses[idx];
      const base: CSSProperties = {
        minHeight: 64,
        borderRadius: 14,
        border: "2px dashed #cbd5e1",
        background: "#f8fafc",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "10px 12px",
        cursor: isChecking || (manualProgress && readyToProceed) ? "default" : "pointer",
        fontSize: 22,
        fontWeight: 400,
        color: "#0f172a",
        userSelect: "none",
        transition: "all 0.15s ease",
      };
      if (st === "correct") {
        if (wordLabelsLayout === "stacked" && stackedCardTheme === "dei") {
          return { ...base, border: "1px solid #DBDBDB", background: "#BDFBDE" };
        }
        return { ...base, border: "2px solid #10b981", background: "#ecfdf5" };
      }
      if (st === "incorrect") {
        if (wordLabelsLayout === "stacked" && stackedCardTheme === "dei") {
          return { ...base, border: "1px solid #DBDBDB", background: "#FFD6D6" };
        }
        return { ...base, border: "2px solid #ef4444", background: "#fef2f2" };
      }
      if (placed[idx]) return { ...base, border: "2px solid #00CED1", background: "#e6fffe" };
      return base;
    };

    const targetPanelStyle = (idx: number): CSSProperties => {
      const st = statuses[idx];
      const base: CSSProperties = {
        width: "100%",
        height: "50%",
        minHeight: 0,
        boxSizing: "border-box",
        borderRadius: 10,
        border: "1px solid #c7d2fe",
        background: "#e0f2fe",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "8px 12px",
        cursor: isChecking || (manualProgress && readyToProceed) ? "default" : "pointer",
        fontSize: 20,
        fontWeight: 400,
        color: "#0f172a",
        userSelect: "none",
        transition: "all 0.15s ease",
        lineHeight: 1.2,
        textAlign: "center",
        wordBreak: "break-word",
        overflow: "auto",
      };
      if (st === "correct") {
        if (wordLabelsLayout === "stacked" && stackedCardTheme === "dei") {
          return { ...base, border: "1px solid #DBDBDB", background: "#BDFBDE" };
        }
        return { ...base, border: "2px solid #10b981", background: "#ecfdf5" };
      }
      if (st === "incorrect") {
        if (wordLabelsLayout === "stacked" && stackedCardTheme === "dei") {
          return { ...base, border: "1px solid #DBDBDB", background: "#FFD6D6" };
        }
        return { ...base, border: "2px solid #ef4444", background: "#fef2f2" };
      }
      if (placed[idx]) return { ...base, border: "2px solid #00CED1", background: "#e6fffe" };
      return base;
    };

    const inner = (
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {shellStyle === "default" ? (
              <div className="text-sm font-semibold text-slate-700">{title}</div>
            ) : null}
            <select
              value={currentExerciseIndex}
              onChange={(e) =>
                setCurrentExerciseIndex(
                  Math.max(0, Math.min(exercises.length - 1, Number(e.target.value))),
                )
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isChecking || (manualProgress && readyToProceed)}
            >
              {exercises.map((ex, idx) => (
                <option key={ex.id} value={idx}>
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
              disabled={isChecking}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            {title}
          </div>
          {subtitle ? (
            <div style={{ marginTop: 6, fontSize: 16, fontWeight: 600, color: "#334155" }}>
              {subtitle}
            </div>
          ) : null}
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
                onClick={() => onPickWord(w)}
                disabled={isChecking || (manualProgress && readyToProceed)}
                style={{
                  padding: "10px 14px",
                  borderRadius: 14,
                  border: active ? "2px solid #00CED1" : "2px solid #e5e7eb",
                  background: active ? "#e6fffe" : "#f8fafc",
                  fontWeight: 400,
                  fontSize: 18,
                  cursor:
                    isChecking || (manualProgress && readyToProceed) ? "default" : "pointer",
                  transform: active ? "translateY(-1px)" : "none",
                  transition: "all 0.15s ease",
                }}
              >
                {w.toLowerCase()}
              </button>
            );
          })}
          {availableWords.length === 0 && (
            <div style={{ color: "#64748b", fontWeight: 400 }}>Слова закончились</div>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: wordLabelsLayout === "stacked" ? 20 : 18,
          }}
        >
          {exercise.columns.map((col, idx) => (
            <div
              key={idx}
              style={{
                borderRadius: wordLabelsLayout === "stacked" ? 18 : 16,
                border:
                  wordLabelsLayout === "stacked" &&
                  stackedCardTheme === "dei" &&
                  statuses[idx] === "correct"
                    ? "1px solid #10B981"
                    : wordLabelsLayout === "stacked" &&
                        stackedCardTheme === "dei" &&
                        statuses[idx] === "incorrect"
                      ? "1px solid #FF0000"
                      : "1px solid #e5e7eb",
                background:
                  wordLabelsLayout === "stacked" &&
                  stackedCardTheme === "dei" &&
                  statuses[idx] === "correct"
                    ? "#ECFDF5"
                    : wordLabelsLayout === "stacked" &&
                        stackedCardTheme === "dei" &&
                        statuses[idx] === "incorrect"
                      ? "#FFEEEE"
                      : "#ffffff",
                padding: wordLabelsLayout === "stacked" ? 20 : 16,
                boxShadow:
                  wordLabelsLayout === "stacked"
                    ? "0 2px 8px rgba(0,0,0,0.07)"
                    : "0 1px 3px rgba(0,0,0,0.08)",
              }}
            >
              {wordLabelsLayout === "stacked" ? (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "stretch",
                    gap: 16,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                      gap: 10,
                      flex: "0 0 auto",
                    }}
                  >
                    {col.words.map((word) => (
                      <div
                        key={word}
                        style={{
                          padding: "10px 16px",
                          borderRadius: 10,
                          border: "1px solid #e5e7eb",
                          background: "#f3f4f6",
                          fontWeight: 400,
                          fontSize: 18,
                          color: "#0f172a",
                          textAlign: "center",
                          maxWidth: 160,
                          lineHeight: 1.2,
                        }}
                      >
                        {word}
                      </div>
                    ))}
                  </div>
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: 0,
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div
                      onClick={() => onColumnClick(idx)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onColumnClick(idx);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      style={targetPanelStyle(idx)}
                    >
                      {placed[idx] ? placed[idx] : null}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    style={{
                      textAlign: "center",
                      fontWeight: 400,
                      color: "#0f172a",
                      marginBottom: 8,
                    }}
                  >
                    {col.words.join(" • ")}
                  </div>
                  <div onClick={() => onColumnClick(idx)} style={cellStyle(idx)}>
                    {placed[idx] ?? "—"}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {manualProgress && readyToProceed && !isLastTask && (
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

        {manualProgress && readyToProceed && isLastTask && (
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

        {manualProgress && feedback ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
          </div>
        ) : null}
      </>
    );

    if (shellStyle === "test02") {
      return (
        <div className="min-h-screen bg-gray-50">
          <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>{inner}</div>
        </div>
      );
    }
    return <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>{inner}</div>;
  };
}

