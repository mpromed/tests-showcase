"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import {
  INSTRUCTION,
  TASKS,
  VERIFY_OK_MS,
  emptyCells,
  isCorrectAssembly,
  joinSyllables,
  type SyllableWord,
} from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export default function Test95Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedWordIndex, setSelectedWordIndex] = useState<number | null>(0);
  const [selectedSyllableIndex, setSelectedSyllableIndex] = useState<number | null>(null);
  const [cells, setCells] = useState<Array<string | null>>([]);
  const [completedWords, setCompletedWords] = useState<Set<number>>(() => new Set());
  const completedWordsRef = useRef<Set<number>>(new Set());
  const [isVerifying, setIsVerifying] = useState(false);
  const [verification, setVerification] = useState<"correct" | "incorrect" | null>(null);
  const [incorrectFlash, setIncorrectFlash] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [readyForNextWord, setReadyForNextWord] = useState(false);
  const [nextWordIndex, setNextWordIndex] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const firstOutcomeRef = useRef<Record<string, "correct" | "incorrect">>({});
  const skipAutoVerifyRef = useRef(false);
  const verifyTimerRef = useRef<number | null>(null);

  const task = TASKS[taskIndex];
  const words = task?.words ?? [];
  const selectedWord: SyllableWord | null =
    selectedWordIndex !== null ? (words[selectedWordIndex] ?? null) : null;
  const isLastTask = taskIndex >= TASKS.length - 1;
  const totalWordCount = useMemo(() => TASKS.reduce((acc, t) => acc + t.words.length, 0), []);

  const clearVerifyTimer = useCallback(() => {
    if (verifyTimerRef.current) {
      window.clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
  }, []);

  const resetTask = useCallback(() => {
    clearVerifyTimer();
    setSelectedWordIndex(0);
    setSelectedSyllableIndex(null);
    setCells([]);
    setCompletedWords(new Set());
    completedWordsRef.current = new Set();
    setIsVerifying(false);
    setVerification(null);
    setIncorrectFlash(false);
    setReadyToProceed(false);
    setReadyForNextWord(false);
    setNextWordIndex(null);
    firstOutcomeRef.current = {};
    skipAutoVerifyRef.current = true;
  }, [clearVerifyTimer]);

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

  useEffect(() => () => clearVerifyTimer(), [clearVerifyTimer]);

  useEffect(() => {
    if (!selectedWord) return;
    skipAutoVerifyRef.current = true;
    setReadyForNextWord(false);
    setNextWordIndex(null);
    setIncorrectFlash(false);
    setVerification(null);
    setIsVerifying(false);
    setCells(emptyCells(selectedWord.syllables.length));
    setSelectedSyllableIndex(null);
  }, [selectedWordIndex, taskIndex]);

  useEffect(() => {
    if (!skipAutoVerifyRef.current || !selectedWord) return;
    const cleared = cells.length === selectedWord.syllables.length && cells.every((c) => c === null);
    if (cleared) skipAutoVerifyRef.current = false;
  }, [cells, selectedWord]);

  const wordKey = (tIdx: number, wIdx: number) => `${tIdx}:${wIdx}`;

  const registerFirst = (key: string, ok: boolean) => {
    if (firstOutcomeRef.current[key]) return;
    firstOutcomeRef.current[key] = ok ? "correct" : "incorrect";
    if (ok) setCorrectCount((c) => c + 1);
    else setIncorrectCount((c) => c + 1);
  };

  const canVerify = useMemo(() => {
    if (incorrectFlash || isVerifying || readyToProceed || readyForNextWord) return false;
    if (!selectedWord || cells.length !== selectedWord.syllables.length) return false;
    return cells.every((c) => c !== null);
  }, [cells, selectedWord, incorrectFlash, isVerifying, readyToProceed, readyForNextWord]);

  const verifyNow = (wordIdx: number, w: SyllableWord, filled: Array<string | null>) => {
    const ok = isCorrectAssembly(filled, w.word);
    registerFirst(wordKey(taskIndex, wordIdx), ok);
    setSelectedSyllableIndex(null);

    if (!ok) {
      setIncorrectFlash(true);
      setVerification("incorrect");
      setIsVerifying(false);
      return;
    }

    setIsVerifying(true);
    setVerification("correct");
    clearVerifyTimer();
    verifyTimerRef.current = window.setTimeout(() => {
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
    }, VERIFY_OK_MS);
  };

  useEffect(() => {
    if (!canVerify || skipAutoVerifyRef.current) return;
    if (selectedWordIndex === null || !selectedWord) return;
    verifyNow(selectedWordIndex, selectedWord, cells);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canVerify]);

  const clearIncorrect = () => {
    if (!selectedWord || !incorrectFlash) return;
    setIncorrectFlash(false);
    setVerification(null);
    setCells(emptyCells(selectedWord.syllables.length));
    setSelectedSyllableIndex(null);
  };

  const onCellClick = (cellIndex: number) => {
    if (!selectedWord || isVerifying || readyToProceed || readyForNextWord || incorrectFlash) return;

    if (selectedSyllableIndex !== null) {
      const syllable = selectedWord.syllables[selectedSyllableIndex] ?? null;
      setCells((prev) => {
        const next = [...prev];
        next[cellIndex] = syllable;
        return next;
      });
      setSelectedSyllableIndex(null);
      return;
    }

    setCells((prev) => {
      if (prev[cellIndex] === null) return prev;
      const next = [...prev];
      next[cellIndex] = null;
      return next;
    });
  };

  const fillCorrect = () => {
    if (!selectedWord || isVerifying || readyToProceed || readyForNextWord) return;
    setIncorrectFlash(false);
    setCells(selectedWord.word ? splitWordToSyllables(selectedWord) : [...selectedWord.syllables]);
    setSelectedSyllableIndex(null);
  };

  const fillRandom = () => {
    if (!selectedWord || isVerifying || readyToProceed || readyForNextWord) return;
    setIncorrectFlash(false);
    setCells(shuffle(selectedWord.syllables));
    setSelectedSyllableIndex(null);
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
        handleFinish();
        return;
      }
      handleNextTask();
    },
    disabled: isVerifying,
  });

  const handleNextWord = () => {
    if (!readyForNextWord || nextWordIndex === null) return;
    setReadyForNextWord(false);
    setNextWordIndex(null);
    setSelectedWordIndex(nextWordIndex);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setReadyToProceed(false);
    setTaskIndex((i) => i + 1);
  };

  const handleFinish = () => {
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

  if (!task) return null;

  const showCompletedAssembly =
    selectedWordIndex !== null &&
    selectedWord !== null &&
    (completedWords.has(selectedWordIndex) || (isVerifying && verification === "correct"));

  const tile: CSSProperties = {
    minWidth: 52,
    height: 48,
    padding: "0 8px",
    borderRadius: 12,
    border: "2px solid #e5e7eb",
    background: "#f8fafc",
    fontWeight: 800,
    fontSize: "clamp(0.95rem, 2.2vw, 1.25rem)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: isVerifying ? "default" : "pointer",
    userSelect: "none",
    transition: "all 0.15s ease",
  };

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-3 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
              disabled={isVerifying || readyToProceed || readyForNextWord}
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {TASKS.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-sm font-semibold text-green-600 sm:text-base">✓ {correctCount}</span>
            <span className="text-sm font-semibold text-red-600 sm:text-base">✗ {incorrectCount}</span>
            <span className="font-mono text-sm sm:text-base">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(0.95rem,2.4vw,1.35rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="grid h-full min-h-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(160px,240px)_1fr] sm:gap-3">
            <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-2 shadow sm:p-3">
              <div className="mb-2 shrink-0 text-sm font-bold text-slate-900">Слоги</div>
              <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
                {words.map((w, idx) => {
                  const done = completedWords.has(idx);
                  const active = selectedWordIndex === idx;
                  return (
                    <button
                      key={`${task.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        if (!done && !readyToProceed && !readyForNextWord && !isVerifying) {
                          setSelectedWordIndex(idx);
                        }
                      }}
                      disabled={done || isVerifying || readyToProceed || readyForNextWord}
                      className="rounded-xl px-2 py-2 text-center text-sm font-bold sm:text-base"
                      style={{
                        border: active ? "2px solid #00CED1" : "2px solid #e5e7eb",
                        background: done ? "#10b981" : active ? "#e6fffe" : "#f8fafc",
                        color: done ? "#ffffff" : "#0f172a",
                        cursor: done || isVerifying ? "not-allowed" : "pointer",
                      }}
                    >
                      {done ? w.word : joinSyllables(w.syllables)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-3 shadow sm:p-4">
              {selectedWord ? (
                <>
                  <div className="mb-3 flex flex-wrap justify-center gap-2 sm:mb-4 sm:gap-3">
                    {selectedWord.syllables.map((syllable, idx) => (
                      <button
                        key={`${task.id}-${selectedWordIndex}-${idx}`}
                        type="button"
                        onClick={() => setSelectedSyllableIndex(idx)}
                        disabled={showCompletedAssembly || isVerifying || readyToProceed || readyForNextWord}
                        style={{
                          ...tile,
                          border: "none",
                          background: selectedSyllableIndex === idx ? "#e6fffe" : "#f8fafc",
                          boxShadow: selectedSyllableIndex === idx ? "0 0 0 2px #00CED1" : "none",
                        }}
                      >
                        {syllable}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-1 flex-col items-center justify-start">
                    {showCompletedAssembly ? (
                      <div
                        className="rounded-xl px-6 py-3 text-center text-xl font-bold sm:text-2xl"
                        style={{ border: "1px solid #10B981", background: "#BDFBDE" }}
                      >
                        {selectedWord.word}
                      </div>
                    ) : incorrectFlash ? (
                      <button
                        type="button"
                        onClick={clearIncorrect}
                        className="rounded-xl px-6 py-3 text-center text-xl font-bold sm:text-2xl"
                        style={{ border: "1px solid #FF0000", background: "#FFD6D6" }}
                      >
                        {joinSyllables(cells.map((c) => c ?? ""))}
                      </button>
                    ) : (
                      <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                        {cells.map((value, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onCellClick(idx)}
                            disabled={isVerifying || readyToProceed || readyForNextWord}
                            style={{
                              ...tile,
                              minWidth: 64,
                              background: value ? "#e6fffe" : "#f1f5f9",
                              border: value ? "2px solid #00CED1" : "2px dashed #cbd5e1",
                            }}
                          >
                            {value ?? ""}
                          </button>
                        ))}
                      </div>
                    )}

                    {readyForNextWord ? (
                      <div className="mt-4 flex justify-center">
                        <button
                          type="button"
                          onClick={handleNextWord}
                          className="rounded-full border-0 bg-emerald-500 px-6 py-2 text-base font-normal text-white transition-[filter] hover:brightness-95 sm:px-8 sm:py-2.5 sm:text-lg"
                        >
                          Далее
                        </button>
                      </div>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center text-sm font-semibold text-slate-500">
                  {readyToProceed ? "Все слова собраны" : "Выберите набор слогов слева"}
                </div>
              )}
            </div>
          </div>
        </div>

        {readyToProceed ? (
          <div className="mt-2 flex shrink-0 justify-center sm:mt-3">
            <button
              type="button"
              onClick={isLastTask ? handleFinish : handleNextTask}
              className="rounded-full border-0 bg-emerald-500 px-6 py-2 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-lg"
            >
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Раскладывает эталонное слово по слогам из данных (с учётом повторов). */
function splitWordToSyllables(item: SyllableWord): string[] {
  const remaining = [...item.syllables];
  const result: string[] = [];
  let rest = item.word;

  while (rest.length > 0 && remaining.length > 0) {
    const idx = remaining.findIndex((s) => rest.startsWith(s));
    if (idx === -1) return [...item.syllables];
    const used = remaining.splice(idx, 1)[0]!;
    result.push(used);
    rest = rest.slice(used.length);
  }

  return result.length === item.syllables.length && rest.length === 0 ? result : [...item.syllables];
}
