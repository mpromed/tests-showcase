"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  FLASH_MS,
  INSTRUCTION,
  SUCCESS_MS,
  evaluateSlots,
  getColumnWords,
  getCorrectWords,
  levels,
  normalizePhrase,
  type SlotIndex,
  type Task,
} from "./tasks-data";

type SlotVisual = "none" | "correct" | "incorrect";
type Phase = "editing" | "flash" | "partial_lock" | "fix_red" | "success";

const EMPTY_SLOTS: [string | null, string | null, string | null] = [null, null, null];
const EMPTY_VISUAL: [SlotVisual, SlotVisual, SlotVisual] = ["none", "none", "none"];
const EMPTY_LOCKED: [boolean, boolean, boolean] = [false, false, false];

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test90Main({ config, onComplete }: TestComponentProps) {
  const [levelIndex, setLevelIndex] = useState(0);
  const [taskIndex, setTaskIndex] = useState(0);
  const [attempt, setAttempt] = useState(1);
  const [slots, setSlots] = useState(EMPTY_SLOTS);
  const [slotVisual, setSlotVisual] = useState(EMPTY_VISUAL);
  const [lockedSlots, setLockedSlots] = useState(EMPTY_LOCKED);
  const [disabledWords, setDisabledWords] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>("editing");
  const [flashResults, setFlashResults] = useState<[boolean, boolean, boolean] | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<SlotIndex | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const taskHadErrorRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);
  const successTimerRef = useRef<number | null>(null);

  const level = levels[levelIndex];
  const task = level?.tasks[taskIndex];
  const isLastTask = levelIndex >= levels.length - 1 && taskIndex >= (level?.tasks.length ?? 1) - 1;

  const questions = level?.questions ?? ["?", "?", "?"];

  const usedWords = useMemo(() => new Set(slots.filter(Boolean) as string[]), [slots]);

  const controlsDisabled = phase === "flash" || phase === "success" || readyToProceed;

  const clearTimers = useCallback(() => {
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (successTimerRef.current) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  }, []);

  const resetTaskState = useCallback(() => {
    clearTimers();
    setSlots(EMPTY_SLOTS);
    setSlotVisual(EMPTY_VISUAL);
    setLockedSlots(EMPTY_LOCKED);
    setDisabledWords(new Set());
    setAttempt(1);
    setPhase("editing");
    setFlashResults(null);
    setReplaceTarget(null);
    setReadyToProceed(false);
    setShowSuccess(false);
    taskHadErrorRef.current = false;
  }, [clearTimers]);

  useEffect(() => {
    resetTaskState();
  }, [levelIndex, taskIndex, resetTaskState]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const handleSuccess = useCallback(() => {
    setSlotVisual(["correct", "correct", "correct"]);
    setPhase("success");
    setShowSuccess(true);
    successTimerRef.current = window.setTimeout(() => {
      setShowSuccess(false);
      if (taskHadErrorRef.current) setIncorrectCount((c) => c + 1);
      else setCorrectCount((c) => c + 1);
      setReadyToProceed(true);
    }, SUCCESS_MS);
  }, []);

  const runValidation = useCallback(
    (currentSlots: [string | null, string | null, string | null], currentAttempt: number) => {
      if (!task) return;

      const { results, allCorrect } = evaluateSlots(task, currentSlots);

      if (allCorrect) {
        handleSuccess();
        return;
      }

      taskHadErrorRef.current = true;

      if (currentAttempt === 1) {
        setFlashResults(results);
        setSlotVisual(results.map((ok) => (ok ? "correct" : "incorrect")) as [SlotVisual, SlotVisual, SlotVisual]);
        setPhase("flash");
        flashTimerRef.current = window.setTimeout(() => {
          setSlots(EMPTY_SLOTS);
          setSlotVisual(EMPTY_VISUAL);
          setLockedSlots(EMPTY_LOCKED);
          setDisabledWords(new Set());
          setAttempt(2);
          setPhase("editing");
          setFlashResults(null);
        }, FLASH_MS);
        return;
      }

      if (currentAttempt === 2) {
        const [correctSubject, correctVerb, correctObject] = getCorrectWords(task);
        const correctList: [string, string, string] = [correctSubject, correctVerb, correctObject];
        const newSlots: [string | null, string | null, string | null] = [...currentSlots];
        const newLocked: [boolean, boolean, boolean] = [...EMPTY_LOCKED];
        const newVisual: [SlotVisual, SlotVisual, SlotVisual] = [...EMPTY_VISUAL];
        const newDisabled = new Set<string>();

        for (let i = 0; i < 3; i += 1) {
          const idx = i as SlotIndex;
          if (results[idx]) {
            newLocked[idx] = true;
            newVisual[idx] = "correct";
            newDisabled.add(correctList[idx]);
          } else {
            newSlots[idx] = null;
            newVisual[idx] = "none";
          }
        }

        setSlots(newSlots);
        setLockedSlots(newLocked);
        setSlotVisual(newVisual);
        setDisabledWords(newDisabled);
        setAttempt(3);
        setPhase("partial_lock");
        return;
      }

      setSlotVisual(results.map((ok) => (ok ? "correct" : "incorrect")) as [SlotVisual, SlotVisual, SlotVisual]);
      setPhase("fix_red");
      setReplaceTarget(null);
    },
    [task, handleSuccess],
  );

  useEffect(() => {
    if (!task || controlsDisabled) return;
    if (!slots.every(Boolean)) return;

    if (phase === "fix_red") {
      if (slotVisual.some((v) => v === "incorrect")) return;
      const { allCorrect } = evaluateSlots(task, slots);
      if (allCorrect) handleSuccess();
      return;
    }

    if (phase === "editing" || phase === "partial_lock") {
      runValidation(slots, attempt);
    }
  }, [slots, phase, attempt, task, controlsDisabled, slotVisual, runValidation, handleSuccess]);

  const handleWordClick = (column: SlotIndex, word: string) => {
    if (controlsDisabled || disabledWords.has(word)) return;

    if (phase === "fix_red") {
      if (replaceTarget === null || replaceTarget !== column) return;
      const newSlots: [string | null, string | null, string | null] = [...slots];
      newSlots[column] = word;
      setSlots(newSlots);
      const [cs, cv, co] = getCorrectWords(task!);
      const expected = [cs, cv, co][column];
      const isOk = normalizePhrase(word) === normalizePhrase(expected);
      const newVisual: [SlotVisual, SlotVisual, SlotVisual] = [...slotVisual];
      newVisual[column] = isOk ? "correct" : "incorrect";
      setSlotVisual(newVisual);
      setReplaceTarget(null);
      return;
    }

    if (lockedSlots[column]) return;

    const newSlots: [string | null, string | null, string | null] = [...slots];
    newSlots[column] = word;
    setSlots(newSlots);
  };

  const handleSlotClick = (index: SlotIndex) => {
    if (controlsDisabled) return;

    if (phase === "fix_red") {
      if (slotVisual[index] === "incorrect") {
        setReplaceTarget((prev) => (prev === index ? null : index));
      }
      return;
    }

    if (lockedSlots[index] || !slots[index]) return;

    const newSlots: [string | null, string | null, string | null] = [...slots];
    newSlots[index] = null;
    setSlots(newSlots);
    const newVisual: [SlotVisual, SlotVisual, SlotVisual] = [...slotVisual];
    newVisual[index] = "none";
    setSlotVisual(newVisual);
  };

  const handleLevelChange = (idx: number) => {
    setLevelIndex(Math.max(0, Math.min(levels.length - 1, Math.trunc(idx))));
    setTaskIndex(0);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min((level?.tasks.length ?? 1) - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    setReadyToProceed(false);

    if (taskIndex < (level?.tasks.length ?? 1) - 1) {
      setTaskIndex((i) => i + 1);
      return;
    }

    if (levelIndex < levels.length - 1) {
      setLevelIndex((i) => i + 1);
      setTaskIndex(0);
    }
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

  const getWordButtonStyle = (column: SlotIndex, word: string) => {
    const inSlot = usedWords.has(word);
    const disabled = disabledWords.has(word);
    const highlightReplace = phase === "fix_red" && replaceTarget === column;
    const flashOk =
      phase === "flash" && flashResults && slots[column] === word && flashResults[column];
    const flashBad =
      phase === "flash" && flashResults && slots[column] === word && !flashResults[column];

    let border = "2px solid #D1D5DB";
    let background = "#F8F9FA";
    let opacity = 1;

    if (flashOk || (inSlot && slotVisual[column] === "correct")) {
      border = "2px solid #10b981";
      background = "#BDFBDE";
    } else if (flashBad || (inSlot && slotVisual[column] === "incorrect")) {
      border = "2px solid #ef4444";
      background = "#FFD6D6";
    } else if (inSlot) {
      border = "2px solid #94a3b8";
      background = "#e2e8f0";
    } else if (highlightReplace) {
      border = "2px solid #00CED1";
      background = "#e6fffe";
    }

    if (disabled) {
      opacity = 0.45;
      background = "#e5e7eb";
    }

    return { border, background, opacity };
  };

  const getSlotStyle = (index: SlotIndex) => {
    const visual = slotVisual[index];
    const isReplace = phase === "fix_red" && replaceTarget === index;

    let border = "2px solid #cbd5e1";
    let background = "#f8fafc";

    if (visual === "correct") {
      border = "2px solid #10b981";
      background = "#BDFBDE";
    } else if (visual === "incorrect") {
      border = "2px solid #ef4444";
      background = "#FFD6D6";
    } else if (isReplace) {
      border = "2px solid #00CED1";
      background = "#e6fffe";
    }

    return { border, background };
  };

  if (!level || !task) return null;

  const canGoNext = readyToProceed && !isLastTask;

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
              value={levelIndex}
              onChange={(e) => handleLevelChange(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
              disabled={controlsDisabled}
            >
              {levels.map((lvl, idx) => (
                <option key={lvl.id} value={idx}>
                  {lvl.name}
                </option>
              ))}
            </select>
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
              disabled={controlsDisabled}
            >
              {level.tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {level.tasks.length}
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

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="rounded-2xl border border-gray-200 bg-white p-2 shadow sm:p-4">
            <div className="mb-2 flex justify-center sm:mb-3">
              <img
                src={`/tests/${config.id}/media/images/${task.image}`}
                alt={`Задание ${task.id}`}
                className="max-h-[clamp(80px,18vh,140px)] w-auto max-w-full object-contain"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = "1";
                    img.src = "/placeholder.svg";
                  }
                }}
              />
            </div>

            <div className="mb-3 grid grid-cols-3 gap-1.5 sm:mb-4 sm:gap-2">
              {questions.map((question, index) => {
                const slotIndex = index as SlotIndex;
                const value = slots[slotIndex];
                const slotStyle = getSlotStyle(slotIndex);
                const canClick =
                  !controlsDisabled &&
                  (phase === "fix_red"
                    ? slotVisual[slotIndex] === "incorrect"
                    : !lockedSlots[slotIndex] && Boolean(value));

                return (
                  <div key={question} className="flex min-w-0 flex-col items-center gap-1">
                    <div className="text-center text-[11px] font-semibold text-slate-600 sm:text-xs">
                      {question}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSlotClick(slotIndex)}
                      disabled={!canClick && !value}
                      style={{
                        ...slotStyle,
                        width: "100%",
                        minHeight: 40,
                        borderRadius: 12,
                        padding: "6px 8px",
                        fontWeight: 600,
                        fontSize: "clamp(0.75rem, 2vw, 0.9rem)",
                        cursor: canClick ? "pointer" : "default",
                        boxSizing: "border-box",
                      }}
                    >
                      {value ?? "…"}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {([0, 1, 2] as SlotIndex[]).map((column) => (
                <div key={column} className="flex min-w-0 flex-col gap-1">
                  <div className="text-center text-[11px] font-semibold text-slate-600 sm:text-xs">
                    {questions[column]}
                  </div>
                  <div className="flex flex-col gap-1">
                    {getColumnWords(task, column).map((word) => {
                      const style = getWordButtonStyle(column, word);
                      const disabled =
                        controlsDisabled ||
                        disabledWords.has(word) ||
                        (phase === "fix_red" && replaceTarget !== null && replaceTarget !== column);

                      return (
                        <button
                          key={`${column}-${word}`}
                          type="button"
                          onClick={() => handleWordClick(column, word)}
                          disabled={disabled}
                          style={{
                            ...style,
                            borderRadius: 10,
                            padding: "6px 8px",
                            fontWeight: 600,
                            fontSize: "clamp(0.72rem, 1.9vw, 0.85rem)",
                            cursor: disabled ? "not-allowed" : "pointer",
                            transition: "all 0.15s ease",
                            boxSizing: "border-box",
                            width: "100%",
                            lineHeight: 1.2,
                          }}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2 text-center text-xs text-slate-500 sm:mt-3 sm:text-sm">
              Попытка {attempt}
            </div>
          </div>
        </div>

        {readyToProceed ? (
          <div className="mt-2 flex shrink-0 justify-center sm:mt-3">
            <button
              type="button"
              onClick={canGoNext ? handleNextTask : handleFinish}
              className="rounded-full border-0 bg-emerald-500 px-6 py-2 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-lg"
            >
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>

      {showSuccess ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      ) : null}
    </div>
  );
}
