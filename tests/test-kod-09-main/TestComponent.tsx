/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { TASKS, type WordPair } from "./tasks-data";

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
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function getCorrectAnswers(w: WordPair): string[] {
  return Array.isArray(w.correct) ? w.correct : [w.correct];
}

function getAnswerRowCount(w: WordPair): number {
  return w.multiAnagram ? getCorrectAnswers(w).length : 1;
}

function emptyCellRows(w: WordPair): Array<Array<string | null>> {
  const len = w.original.length;
  return Array.from({ length: getAnswerRowCount(w) }, () => new Array<string | null>(len).fill(null));
}

function verifyMultiAnagramAnswers(corrects: string[], rows: string[][]): boolean {
  const norm = (s: string) => String(s ?? "").trim().toLowerCase();
  const users = rows.map((r) => norm(r.join("")));
  if (users.some((u) => !u)) return false;
  if (new Set(users).size !== users.length) return false;
  const normCorrects = corrects.map(norm);
  if (users.length !== normCorrects.length) return false;
  const remaining = [...normCorrects];
  for (const u of users) {
    const idx = remaining.indexOf(u);
    if (idx === -1) return false;
    remaining.splice(idx, 1);
  }
  return remaining.length === 0;
}

/** Какие строки совпали с одним из правильных ответов (без повторного использования варианта). */
function getCorrectRowMask(w: WordPair, rows: string[][]): boolean[] {
  const norm = (s: string) => String(s ?? "").trim().toLowerCase();
  const corrects = getCorrectAnswers(w).map(norm);
  const users = rows.map((r) => norm(r.join("")));
  const mask = rows.map(() => false);
  const usedCorrect = new Set<number>();

  for (let ri = 0; ri < rows.length; ri++) {
    const u = users[ri];
    if (!u) continue;
    const ci = corrects.findIndex((c, idx) => c === u && !usedCorrect.has(idx));
    if (ci !== -1) {
      usedCorrect.add(ci);
      mask[ri] = true;
    }
  }
  return mask;
}

export default function TestKod09Main({ config, onComplete }: TestComponentProps) {
  const taskNumbers = useMemo(() => Object.keys(TASKS).map(Number).sort((a, b) => a - b), []);
  const totalWordCount = useMemo(
    () => taskNumbers.reduce((acc, t) => acc + (TASKS[t] ?? []).length, 0),
    [taskNumbers],
  );
  const [taskNo, setTaskNo] = useState<number>(taskNumbers[0] ?? 1);

  const words: WordPair[] = TASKS[taskNo] ?? [];
  const [selectedWordIndex, setSelectedWordIndex] = useState<number | null>(0);
  const selectedWord = selectedWordIndex !== null ? words[selectedWordIndex] : null;

  const [selectedLetterIndex, setSelectedLetterIndex] = useState<number | null>(null);
  const [cellRows, setCellRows] = useState<Array<Array<string | null>>>([]);
  /** Строки с верным словом после проверки — показываются в зелёной рамке и не редактируются. */
  const [lockedRows, setLockedRows] = useState<Set<number>>(() => new Set());
  /** Неверные строки: кратко красная рамка, затем очистка. */
  const [incorrectFlashRows, setIncorrectFlashRows] = useState<Set<number>>(() => new Set());
  const [completedWords, setCompletedWords] = useState<Set<number>>(() => new Set());
  const completedWordsRef = useRef<Set<number>>(new Set());
  const [verification, setVerification] = useState<Outcome | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [readyForNextWord, setReadyForNextWord] = useState(false);
  const [nextWordIndex, setNextWordIndex] = useState<number | null>(null);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const [isTestCompleted, setIsTestCompleted] = useState(false);

  // One word puzzle = one final outcome based on FIRST verification.
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});

  // Prevent auto-verification from firing during word switches.
  // Without this, we can verify a NEW word using OLD filled cells (race between effects),
  // which looks like: "Правильно!" -> "Неправильно" and breaks stats.
  const skipAutoVerifyRef = useRef(false);

  const finishTest = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setIsTestCompleted(true);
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

  useEffect(() => {
    setSelectedWordIndex(0);
    setSelectedLetterIndex(null);
    setCompletedWords(new Set());
    completedWordsRef.current = new Set();
    setVerification(null);
    setIsVerifying(false);
    setCellRows([]);
    setLockedRows(new Set());
    setIncorrectFlashRows(new Set());
    setCorrectCount(0);
    setIncorrectCount(0);
    correctCountRef.current = 0;
    incorrectCountRef.current = 0;
    firstOutcomeRef.current = {};
    completedRef.current = false;
    setIsTestCompleted(false);
    setReadyToProceed(false);
    setReadyForNextWord(false);
    setNextWordIndex(null);
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    setElapsedMs(0);
  }, [taskNo]);

  const isLastTask = taskNo >= (taskNumbers[taskNumbers.length - 1] ?? taskNo);

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    const currentIndex = taskNumbers.findIndex((n) => n === taskNo);
    const nextTaskNo = taskNumbers[currentIndex + 1];
    if (nextTaskNo !== undefined) setTaskNo(nextTaskNo);
  };

  const handleFinishAfterSuccess = () => {
    if (!readyToProceed || !isLastTask) return;
    finishTest();
  };

  const handleNextWord = () => {
    if (!readyForNextWord || nextWordIndex === null) return;
    setReadyForNextWord(false);
    setNextWordIndex(null);
    setSelectedWordIndex(nextWordIndex);
  };

  useEffect(() => {
    if (!selectedWord) return;
    // switching word: block auto-verify until cells are truly reset
    skipAutoVerifyRef.current = true;
    setReadyForNextWord(false);
    setNextWordIndex(null);
    setLockedRows(new Set());
    setIncorrectFlashRows(new Set());
    setCellRows(emptyCellRows(selectedWord));
    setSelectedLetterIndex(null);
    setVerification(null);
  }, [selectedWordIndex, taskNo]);

  useEffect(() => {
    if (!skipAutoVerifyRef.current) return;
    if (selectedWordIndex === null || !selectedWord) return;
    const expectedRows = getAnswerRowCount(selectedWord);
    const cleared =
      cellRows.length === expectedRows &&
      cellRows.every(
        (row, i) =>
          lockedRows.has(i) ||
          (row.length === selectedWord.original.length && row.every((c) => c === null)),
      );
    if (cleared) skipAutoVerifyRef.current = false;
  }, [cellRows, lockedRows, selectedWord, selectedWordIndex]);

  const wordKey = (task: number, idx: number) => `${task}:${idx}`;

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

  const canVerify = useMemo(() => {
    if (incorrectFlashRows.size > 0) return false;
    if (!selectedWord || cellRows.length === 0) return false;
    if (cellRows.length !== getAnswerRowCount(selectedWord)) return false;
    return cellRows.every((row) => row.length > 0 && row.every((c) => c !== null));
  }, [cellRows, selectedWord, incorrectFlashRows]);

  const norm = (s: string) => String(s ?? "").trim().toLowerCase();
  const verifyNow = (wordIdx: number, w: WordPair, rows: string[][]) => {
    setReadyForNextWord(false);
    setNextWordIndex(null);

    const corrects = getCorrectAnswers(w);
    const match = (a: string, b: string) => norm(a) === norm(b);

    let ok = false;
    if (w.multiAnagram) {
      ok = verifyMultiAnagramAnswers(corrects, rows);
    } else {
      const user1 = rows[0]?.join("").trim() ?? "";
      ok = corrects.some((c) => match(user1, c));
    }

    const key = wordKey(taskNo, wordIdx);
    registerFirst(key, ok);

    setIsVerifying(true);

    if (ok) {
      setVerification("correct");
      window.setTimeout(() => {
        const nextCompleted = new Set(completedWordsRef.current);
        nextCompleted.add(wordIdx);
        completedWordsRef.current = nextCompleted;
        setCompletedWords(nextCompleted);

        const allDone = words.every((_, idx) => nextCompleted.has(idx));
        if (allDone) {
          setSelectedWordIndex(null);
          setReadyToProceed(true);
          setReadyForNextWord(false);
          setNextWordIndex(null);
          setIsVerifying(false);
          setVerification(null);
          return;
        }

        const nextIdx = words.findIndex((_, idx) => idx !== wordIdx && !nextCompleted.has(idx));
        setVerification(null);
        setIsVerifying(false);
        setReadyForNextWord(nextIdx !== -1);
        setNextWordIndex(nextIdx === -1 ? null : nextIdx);
        setSelectedLetterIndex(null);
      }, 1000);
      return;
    }

    const correctMask = getCorrectRowMask(w, rows);
    const incorrectIndices = rows
      .map((row, i) =>
        row.some((c) => c !== null && String(c).length > 0) && !correctMask[i] ? i : -1,
      )
      .filter((i) => i >= 0);

    setLockedRows((prevLocked) => {
      const nextLocked = new Set(prevLocked);
      correctMask.forEach((isRowCorrect, i) => {
        if (isRowCorrect) nextLocked.add(i);
      });
      return nextLocked;
    });
    setIncorrectFlashRows(new Set(incorrectIndices));
    setSelectedLetterIndex(null);
    setIsVerifying(false);
    setVerification(null);
  };

  useEffect(() => {
    if (isVerifying) return;
    if (readyForNextWord || readyToProceed) return;
    if (!selectedWord || selectedWordIndex === null) return;
    if (skipAutoVerifyRef.current) return;

    if (!canVerify) return;
    verifyNow(
      selectedWordIndex,
      selectedWord,
      cellRows.map((row) => row.map((c) => c ?? "")),
    );
  }, [
    canVerify,
    cellRows,
    isVerifying,
    readyForNextWord,
    readyToProceed,
    selectedWord,
    selectedWordIndex,
    taskNo,
  ]);

  const clearIncorrectRow = (rowIndex: number) => {
    if (!selectedWord || !incorrectFlashRows.has(rowIndex)) return;
    const empty = new Array<string | null>(selectedWord.original.length).fill(null);
    setIncorrectFlashRows((prev) => {
      const next = new Set(prev);
      next.delete(rowIndex);
      return next;
    });
    setCellRows((prev) => prev.map((row, i) => (i === rowIndex ? [...empty] : row)));
    setSelectedLetterIndex(null);
  };

  const onCellClick = (rowIndex: number, cellIndex: number) => {
    if (!selectedWord || isVerifying || readyToProceed || readyForNextWord) return;
    if (lockedRows.has(rowIndex) || incorrectFlashRows.has(rowIndex)) return;

    if (selectedLetterIndex !== null) {
      const letter = selectedWord.original[selectedLetterIndex] ?? null;
      setCellRows((prev) => {
        const row = prev[rowIndex];
        if (!row) return prev;
        const next = prev.map((r) => [...r]);
        next[rowIndex]![cellIndex] = letter;
        return next;
      });
      setSelectedLetterIndex(null);
      return;
    }

    setCellRows((prev) => {
      const row = prev[rowIndex];
      if (!row || row[cellIndex] === null) return prev;
      const next = prev.map((r) => [...r]);
      next[rowIndex]![cellIndex] = null;
      return next;
    });
  };

  const fillCorrect = () => {
    if (!selectedWord || selectedWordIndex === null || isVerifying || readyToProceed || readyForNextWord) return;
    const corrects = getCorrectAnswers(selectedWord);
    setCellRows(corrects.map((word) => word.split("").map((ch) => ch)));
    setSelectedLetterIndex(null);
  };

  const fillRandom = () => {
    if (!selectedWord || isVerifying || readyToProceed || readyForNextWord) return;
    setCellRows(
      Array.from({ length: getAnswerRowCount(selectedWord) }, () =>
        shuffle(selectedWord.original.split("")).map((ch) => ch),
      ),
    );
    setSelectedLetterIndex(null);
  };

  useTestDebugShortcuts({
    disabled: isVerifying,
    onFillRandom: fillRandom,
    onFillCorrect: fillCorrect,
    allowWhenTyping: true,
  });
  useTestAutoRun({
    totalSteps: totalWordCount,
    fillRandom,
    fillCorrect,
    submitCurrent: () => {
      if (readyForNextWord) {
        handleNextWord();
        return;
      }
      if (!readyToProceed) return;
      if (isLastTask) {
        finishTest();
        return;
      }
      handleNextTask();
    },
    disabled: isVerifying,
  });

  const tile: CSSProperties = {
    width: 56,
    height: 56,
    borderRadius: 12,
    border: "2px solid #e5e7eb",
    background: "#f8fafc",
    fontWeight: 900,
    fontSize: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: isVerifying ? "default" : "pointer",
    userSelect: "none",
    transition: "all 0.15s ease",
  };

  const sourceLetterStyle = (active: boolean): CSSProperties => ({
    ...tile,
    border: "none",
    background: active ? "#e6fffe" : "#f8fafc",
    cursor: isVerifying || readyToProceed || readyForNextWord ? "default" : "pointer",
  });

  const assembledWordStyle: CSSProperties = {
    borderRadius: 12,
    border: "1px solid #10B981",
    background: "#BDFBDE",
    padding: "14px 28px",
    fontWeight: 900,
    fontSize: 22,
    lineHeight: 1.2,
    color: "#0f172a",
    textAlign: "center",
    userSelect: "none",
    boxSizing: "border-box",
  };

  const assembledIncorrectStyle: CSSProperties = {
    ...assembledWordStyle,
    border: "1px solid #FF0000",
    background: "#FFD6D6",
  };

  const showCompletedAssembly =
    selectedWordIndex !== null &&
    selectedWord !== null &&
    (completedWords.has(selectedWordIndex) ||
      (isVerifying && verification === "correct"));

  if (isTestCompleted) {
    return (
      <div style={{ padding: 24, maxWidth: 1200, margin: "0 auto" }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "2px solid #10b981",
            padding: 40,
            textAlign: "center",
            boxShadow: "0 4px 20px rgba(16, 185, 129, 0.2)",
          }}
        >
          <div style={{ fontWeight: 900, fontSize: 28, color: "#10b981", marginBottom: 24 }}>
            Тест завершён
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 32, flexWrap: "wrap", marginBottom: 16 }}>
            <div style={{ fontWeight: 900, color: "#10b981" }}>Верно: {correctCount}</div>
            <div style={{ fontWeight: 900, color: "#ef4444" }}>Ошибок: {incorrectCount}</div>
            <div style={{ fontWeight: 900, color: "#64748b" }}>
              Время: {Math.floor(elapsedMs / 1000)} с
            </div>
          </div>
          <div style={{ color: "#64748b", fontWeight: 700 }}>
            Результаты отправлены. Можно закрыть страницу или вернуться назад.
          </div>
        </div>
      </div>
    );
  }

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
              value={taskNo}
              onChange={(e) => setTaskNo(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={isVerifying || readyToProceed || readyForNextWord}
            >
              {taskNumbers.map((n) => (
                <option key={n} value={n}>
                  Задание {n}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {taskNo} из {taskNumbers.length}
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
              disabled={isVerifying}
            >
              Завершить тест
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: "0 24px 24px", maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Переставьте буквы в слове, чтобы получилось другое слово
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}>
          <div
          style={{
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            padding: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            height: "fit-content",
          }}
          >
            <div style={{ fontWeight: 900, color: "#0f172a", marginBottom: 10 }}>Слова</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {words.map((w, idx) => {
                const done = completedWords.has(idx);
                const active = selectedWordIndex === idx;
                return (
                  <button
                    key={`${taskNo}-${idx}`}
                    type="button"
                  onClick={() => (!done && !readyToProceed && !readyForNextWord ? setSelectedWordIndex(idx) : undefined)}
                  disabled={done || isVerifying || readyToProceed || readyForNextWord}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: active ? "2px solid #00CED1" : "2px solid #e5e7eb",
                      background: done ? "#10b981" : active ? "#e6fffe" : "#f8fafc",
                      color: done ? "#ffffff" : "#0f172a",
                      fontWeight: 900,
                      fontSize: 18,
                      cursor: done || isVerifying ? "not-allowed" : "pointer",
                      opacity: done ? 0.9 : 1,
                    }}
                  >
                    {w.original}
                  </button>
                );
              })}
            </div>
          </div>

          <div
          style={{
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "#ffffff",
            padding: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
          }}
          >
            {selectedWord ? (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    gap: 10,
                    flexWrap: "wrap",
                    marginBottom: 16,
                  }}
                >
                  {selectedWord.original.split("").map((ch, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedLetterIndex(idx)}
                      disabled={
                        showCompletedAssembly || isVerifying || readyToProceed || readyForNextWord
                      }
                      style={sourceLetterStyle(selectedLetterIndex === idx)}
                    >
                      {ch}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
                  {cellRows.map((row, rowIdx) => {
                    const rowLocked = showCompletedAssembly || lockedRows.has(rowIdx);
                    if (rowLocked) {
                      return (
                        <div key={rowIdx} style={assembledWordStyle}>
                          {row.join("")}
                        </div>
                      );
                    }
                    if (incorrectFlashRows.has(rowIdx)) {
                      return (
                        <div
                          key={rowIdx}
                          role="button"
                          tabIndex={readyToProceed || readyForNextWord ? -1 : 0}
                          onClick={() => clearIncorrectRow(rowIdx)}
                          onKeyDown={(e) => {
                            if (readyToProceed || readyForNextWord) return;
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              clearIncorrectRow(rowIdx);
                            }
                          }}
                          style={{
                            ...assembledIncorrectStyle,
                            cursor: readyToProceed || readyForNextWord ? "default" : "pointer",
                          }}
                        >
                          {row.join("")}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={rowIdx}
                        style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}
                      >
                        {row.map((ch, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onCellClick(rowIdx, idx)}
                            disabled={isVerifying || readyToProceed || readyForNextWord}
                            style={{
                              ...tile,
                              background: ch ? "#e6fffe" : "#f1f5f9",
                              border: ch ? "2px solid #00CED1" : "2px dashed #cbd5e1",
                            }}
                          >
                            {ch ?? ""}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>

              {readyForNextWord && (
                <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
                  <button
                    type="button"
                    onClick={handleNextWord}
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
                    Далее
                  </button>
                </div>
              )}
              </>
            ) : (
              <div style={{ textAlign: "center", color: "#64748b", fontWeight: 800, padding: 30 }}>
                Выберите слово слева
              </div>
            )}
          </div>
        </div>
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
  );
}

