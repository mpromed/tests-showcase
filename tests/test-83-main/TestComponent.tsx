"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  areAllBlanksFilled,
  getBankWords,
  isBankWordVisible,
  tasks,
  type Task,
} from "./tasks-data";

const ERROR_FLASH_MS = 1000;
const DRAG_MIME = "application/x-test-83-word";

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

export default function Test83Main({ config, onComplete }: TestComponentProps) {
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

        const isRowCorrect = nextFilled[i] === task.phrases[i].fistPart;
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
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    setTaskIndex(next);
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
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={controlsDisabled}
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {tasks.length}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
              disabled={isValidating}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            {INSTRUCTION}
          </div>
        </div>

        <div
          onDragOver={(event) => {
            if (bankDropActive) event.preventDefault();
          }}
          onDrop={handleDropOnBank}
          style={{
            borderRadius: 16,
            border: bankDropActive ? "2px solid #00CED1" : "1px solid #e5e7eb",
            background: bankDropActive ? "#e6fffe" : "#ffffff",
            padding: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
            marginBottom: 16,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            justifyContent: "center",
            transition: "all 0.15s ease",
          }}
        >
          {shuffledBankWords.map((word, bankIndex) => {
            if (!isBankWordVisible(word, filledBlanks)) return null;

            const active = selectedWord === word;
            const highlight = blankPicked || (isDragging && dragPayload?.type === "bank" && dragPayload.word === word);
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
                  minWidth: 72,
                  padding: "10px 12px",
                  borderRadius: 14,
                  border: active || highlight ? "2px solid #00CED1" : "2px solid #e5e7eb",
                  background: active ? "#e6fffe" : "#f8fafc",
                  fontWeight: 700,
                  fontSize: 15,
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

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            maxWidth: 560,
            width: "100%",
            margin: "0 auto",
          }}
        >
          {task.phrases.map((phrase, idx) => {
            const val = filledBlanks[idx];
            const isLocked = correctRows[idx];
            const v = validation[idx];
            const isCorrect = v === true || isLocked;
            const isIncorrect = v === false || wrongBlanksFlash.includes(idx);
            const blankActive = selectedBlankIndex === idx;
            const canPlaceHere = (selectedWord !== null || isDragging) && !isLocked;
            const isDropTarget = isDragging && !isLocked;
            const isDragSource =
              dragPayload?.type === "blank" && dragPayload.blankIndex === idx;

            const cardBorder = isCorrect ? "#10b981" : isIncorrect ? "#ef4444" : "#e5e7eb";
            const cardBg = isCorrect ? "#ecfdf5" : isIncorrect ? "#fef2f2" : "#ffffff";

            return (
              <div
                key={`${task.id}-phrase-${idx}`}
                style={{
                  borderRadius: 16,
                  border: `1px solid ${cardBorder}`,
                  background: cardBg,
                  padding: 14,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                {isLocked && val ? (
                  <span style={{ fontWeight: 700, color: "#0f172a", textTransform: "uppercase" }}>
                    {val} {phrase.secondPart}
                  </span>
                ) : (
                  <>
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
                        fontSize: 15,
                        cursor:
                          controlsDisabled || isLocked
                            ? "not-allowed"
                            : val
                              ? "grab"
                              : "pointer",
                        opacity: isLocked ? 0.75 : isDragSource ? 0.55 : 1,
                      }}
                    >
                      {val ?? "…"}
                    </button>
                    <span style={{ fontWeight: 600, color: "#0f172a", textTransform: "uppercase" }}>
                      {phrase.secondPart}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {readyToProceed && !isLastTask ? (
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
        ) : null}

        {readyToProceed && isLastTask ? (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={handleFinish}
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
      </div>

      {feedback ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      ) : null}
    </div>
  );
}
