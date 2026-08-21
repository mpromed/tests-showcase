"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  areAllBlanksFilled,
  getBankWords,
  isBankWordVisible,
  isCorrectPlacement,
  tasks,
  type Task,
} from "./tasks-data";

const ERROR_FLASH_MS = 1000;
const DRAG_MIME = "application/x-test-89-word";

type DragPayload =
  | { type: "bank"; word: string }
  | { type: "blank"; word: string; blankIndex: number };

function parseDragPayload(event: React.DragEvent): DragPayload | null {
  const raw = event.dataTransfer.getData(DRAG_MIME);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DragPayload;
  } catch {
    return null;
  }
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test89Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedBlankIndex, setSelectedBlankIndex] = useState<number | null>(null);
  const [filledBlanks, setFilledBlanks] = useState<(string | null)[]>([]);
  const [correctRows, setCorrectRows] = useState<boolean[]>([]);
  const [validation, setValidation] = useState<Array<boolean | null>>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [wrongBlanksFlash, setWrongBlanksFlash] = useState<number[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const taskHadErrorRef = useRef(false);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;
  const controlsDisabled = isValidating || readyToProceed;
  const shuffledBankWords = useMemo(
    () => (task ? shuffle(getBankWords(task)) : []),
    [taskIndex, task],
  );

  const resetTaskState = useCallback((forTask: Task) => {
    const count = forTask.phrases.length;
    setFilledBlanks(Array(count).fill(null));
    setCorrectRows(Array(count).fill(false));
    setValidation(Array(count).fill(null));
    setSelectedWord(null);
    setSelectedBlankIndex(null);
    setWrongBlanksFlash([]);
    setIsValidating(false);
    setFeedback(null);
    setDragPayload(null);
    taskHadErrorRef.current = false;
    setReadyToProceed(false);
  }, []);

  useEffect(() => {
    if (task) resetTaskState(task);
  }, [task, resetTaskState]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const validateAll = useCallback(
    (filled: (string | null)[], correct: boolean[]) => {
      if (!task) return;

      setIsValidating(true);

      const nextCorrect = [...correct];
      const nextFilled = [...filled];
      const nextValidation: (boolean | null)[] = correct.map((locked) =>
        locked ? true : null,
      );
      const wrongIndices: number[] = [];
      let hadError = false;

      for (let i = 0; i < task.phrases.length; i += 1) {
        if (nextCorrect[i]) continue;

        const isRowCorrect = isCorrectPlacement(task, i, nextFilled[i] ?? "");
        nextValidation[i] = isRowCorrect;

        if (isRowCorrect) {
          nextCorrect[i] = true;
        } else {
          hadError = true;
          wrongIndices.push(i);
          nextFilled[i] = null;
        }
      }

      setValidation(nextValidation);

      if (hadError) {
        taskHadErrorRef.current = true;
        setWrongBlanksFlash(wrongIndices);
        window.setTimeout(() => {
          setWrongBlanksFlash([]);
          setValidation((prev) => prev.map((v, i) => (wrongIndices.includes(i) ? null : v)));
          setIsValidating(false);
        }, ERROR_FLASH_MS);
      } else {
        setWrongBlanksFlash([]);
      }

      setCorrectRows(nextCorrect);
      setFilledBlanks(nextFilled);

      if (nextCorrect.every(Boolean)) {
        setFeedback("correct");
        window.setTimeout(() => setFeedback(null), 900);
        window.setTimeout(() => {
          if (taskHadErrorRef.current) setIncorrectCount((c) => c + 1);
          else setCorrectCount((c) => c + 1);
          setIsValidating(false);
          setReadyToProceed(true);
        }, hadError ? 0 : 400);
      } else if (!hadError) {
        setIsValidating(false);
      }
    },
    [task],
  );

  const assignWordToBlank = useCallback(
    (word: string, targetIndex: number, sourceIndex: number | null = null) => {
      if (!task || readyToProceed || isValidating) return;
      if (correctRows[targetIndex]) return;
      if (sourceIndex !== null && correctRows[sourceIndex]) return;

      const nextFilled = [...filledBlanks];
      if (sourceIndex !== null && sourceIndex !== targetIndex) {
        nextFilled[sourceIndex] = null;
      }
      nextFilled[targetIndex] = word;

      setFilledBlanks(nextFilled);
      setValidation((prev) => {
        const next = [...prev];
        if (sourceIndex !== null && sourceIndex !== targetIndex) next[sourceIndex] = null;
        next[targetIndex] = null;
        return next;
      });
      setSelectedWord(null);
      setSelectedBlankIndex(null);

      if (areAllBlanksFilled(nextFilled, correctRows)) {
        validateAll(nextFilled, correctRows);
      }
    },
    [task, readyToProceed, isValidating, correctRows, filledBlanks, validateAll],
  );

  const placeWord = (word: string, blankIndex: number) => {
    assignWordToBlank(word, blankIndex);
  };

  const clearBlank = (index: number) => {
    if (readyToProceed || isValidating || correctRows[index]) return;
    setFilledBlanks((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
    setValidation((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  };

  const handleWordClick = (word: string) => {
    if (readyToProceed || isValidating) return;
    if (selectedBlankIndex !== null) {
      placeWord(word, selectedBlankIndex);
      return;
    }
    setSelectedWord((prev) => (prev === word ? null : word));
  };

  const handleBlankClick = (index: number) => {
    if (readyToProceed || isValidating || correctRows[index]) return;

    if (selectedWord) {
      placeWord(selectedWord, index);
      return;
    }

    if (filledBlanks[index]) {
      clearBlank(index);
      return;
    }

    setSelectedBlankIndex((prev) => (prev === index ? null : index));
  };

  const handleBankDragStart = (word: string, event: React.DragEvent<HTMLButtonElement>) => {
    if (controlsDisabled) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { type: "bank", word };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setDragPayload(payload);
    setSelectedWord(null);
    setSelectedBlankIndex(null);
  };

  const handleBlankDragStart = (
    blankIndex: number,
    word: string,
    event: React.DragEvent<HTMLButtonElement>,
  ) => {
    if (controlsDisabled || correctRows[blankIndex]) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { type: "blank", word, blankIndex };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setDragPayload(payload);
    setSelectedWord(null);
    setSelectedBlankIndex(null);
  };

  const handleDragEnd = () => {
    setDragPayload(null);
  };

  const handleDropOnBlank = (blankIndex: number, event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragPayload(null);
    if (readyToProceed || isValidating || correctRows[blankIndex]) return;

    const payload = parseDragPayload(event);
    if (!payload) return;

    if (payload.type === "bank") {
      assignWordToBlank(payload.word, blankIndex);
      return;
    }

    if (payload.blankIndex === blankIndex) return;
    assignWordToBlank(payload.word, blankIndex, payload.blankIndex);
  };

  const handleDropOnBank = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragPayload(null);
    if (readyToProceed || isValidating) return;

    const payload = parseDragPayload(event);
    if (payload?.type === "blank") {
      clearBlank(payload.blankIndex);
    }
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx))));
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

  const blankPicked = selectedBlankIndex !== null;
  const isDragging = dragPayload !== null;
  const bankDropActive = dragPayload?.type === "blank";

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
              disabled={controlsDisabled}
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {tasks.length}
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
              disabled={isValidating}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(0.95rem,2.4vw,1.5rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div
          className="mb-2 shrink-0 rounded-2xl bg-white p-2 shadow sm:mb-3 sm:p-3"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            justifyContent: "center",
            border: bankDropActive ? "2px solid #00CED1" : "2px solid #e5e7eb",
            background: bankDropActive ? "#e6fffe" : "#ffffff",
          }}
          onDragOver={(event) => {
            if (bankDropActive) event.preventDefault();
          }}
          onDrop={handleDropOnBank}
        >
          {shuffledBankWords.map((word, bankIndex) => {
            if (!isBankWordVisible(word, filledBlanks)) return null;

            const active = selectedWord === word;
            const highlight =
              blankPicked || (isDragging && dragPayload?.type === "bank" && dragPayload.word === word);
            const isDragSource = dragPayload?.type === "bank" && dragPayload.word === word;

            return (
              <button
                key={`${task.id}-bank-${bankIndex}`}
                type="button"
                draggable={!controlsDisabled}
                onDragStart={(event) => handleBankDragStart(word, event)}
                onDragEnd={handleDragEnd}
                onClick={() => handleWordClick(word)}
                disabled={controlsDisabled}
                style={{
                  minWidth: 68,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: active || highlight ? "2px solid #00CED1" : "2px solid #D1D5DB",
                  background: active ? "#e6fffe" : "#F8F9FA",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: controlsDisabled ? "not-allowed" : "grab",
                  opacity: controlsDisabled ? 0.6 : isDragSource ? 0.55 : 1,
                  transition: "all 0.15s ease",
                }}
              >
                {word}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid shrink-0 grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-2.5">
            {task.phrases.map((phrase, idx) => {
              const val = filledBlanks[idx];
              const isLocked = correctRows[idx];
              const v = validation[idx];
              const isCorrect = v === true || isLocked;
              const isIncorrect = v === false || wrongBlanksFlash.includes(idx);
              const blankActive = selectedBlankIndex === idx;
              const canPlaceHere = (selectedWord !== null || isDragging) && !isLocked;
              const isDropTarget = isDragging && !isLocked;
              const isDragSource = dragPayload?.type === "blank" && dragPayload.blankIndex === idx;

              const cardBorder = isCorrect ? "#10b981" : isIncorrect ? "#ef4444" : "#e5e7eb";
              const cardBg = isCorrect ? "#ecfdf5" : isIncorrect ? "#fef2f2" : "#ffffff";

              return (
                <div
                  key={`${task.id}-phrase-${idx}`}
                  style={{
                    borderRadius: 14,
                    border: `1px solid ${cardBorder}`,
                    background: cardBg,
                    padding: "10px 12px",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    minWidth: 0,
                    alignSelf: "start",
                    width: "100%",
                  }}
                >
                  {isLocked && val ? (
                    <span style={{ fontWeight: 700, color: "#0f172a", textAlign: "center", lineHeight: 1.3 }}>
                      {phrase.firstWord} — {val}
                    </span>
                  ) : (
                    <>
                      <span style={{ fontWeight: 600, color: "#0f172a" }}>{phrase.firstWord}</span>
                      <span style={{ fontWeight: 500, color: "#64748b" }}>—</span>
                      <button
                        type="button"
                        draggable={Boolean(val) && !controlsDisabled && !isLocked}
                        onDragStart={(event) => val && handleBlankDragStart(idx, val, event)}
                        onDragEnd={handleDragEnd}
                        onDragOver={(event) => {
                          if (isDropTarget) event.preventDefault();
                        }}
                        onDrop={(event) => handleDropOnBlank(idx, event)}
                        onClick={() => handleBlankClick(idx)}
                        disabled={controlsDisabled || isLocked}
                        style={{
                          minWidth: val ? undefined : 56,
                          padding: "8px 10px",
                          borderRadius: 12,
                          border: isCorrect
                            ? "2px solid #10b981"
                            : isIncorrect
                              ? "2px solid #ef4444"
                              : blankActive || canPlaceHere || isDropTarget
                                ? "2px solid #00CED1"
                                : "2px solid #cbd5e1",
                          background: val ? "#e6fffe" : "#f1f5f9",
                          fontWeight: 700,
                          fontSize: 14,
                          cursor:
                            controlsDisabled || isLocked ? "not-allowed" : val ? "grab" : "pointer",
                          opacity: isLocked ? 0.75 : isDragSource ? 0.55 : 1,
                        }}
                      >
                        {val ?? "…"}
                      </button>
                    </>
                  )}
                </div>
              );
            })}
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

      {feedback ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      ) : null}
    </div>
  );
}
