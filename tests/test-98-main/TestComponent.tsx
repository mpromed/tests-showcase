"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { FLASH_MS, GRID_SIZE, INSTRUCTION, TARGET_MAX, TASKS } from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test98Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [expected, setExpected] = useState(1);
  const [found, setFound] = useState<Set<number>>(() => new Set());
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const flashTimerRef = useRef<number | null>(null);

  const task = TASKS[taskIndex];
  const isLastTask = taskIndex >= TASKS.length - 1;

  const clearFlash = useCallback(() => {
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  const resetRound = useCallback(() => {
    clearFlash();
    setExpected(1);
    setFound(new Set());
    setWrongCell(null);
    setReadyToProceed(false);
  }, [clearFlash]);

  useEffect(() => {
    resetRound();
  }, [taskIndex, resetRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => () => clearFlash(), [clearFlash]);

  const handleCellClick = (value: number) => {
    if (!task || readyToProceed) return;
    if (found.has(value)) return;

    if (value === expected) {
      const nextFound = new Set(found);
      nextFound.add(value);
      setFound(nextFound);
      setWrongCell(null);
      setCorrectCount((c) => c + 1);

      if (expected >= TARGET_MAX) {
        setExpected(TARGET_MAX + 1);
        setReadyToProceed(true);
        return;
      }
      setExpected((n) => n + 1);
      return;
    }

    setIncorrectCount((c) => c + 1);
    setWrongCell(value);
    clearFlash();
    flashTimerRef.current = window.setTimeout(() => setWrongCell(null), FLASH_MS);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    setReadyToProceed(false);
    if (taskIndex < TASKS.length - 1) setTaskIndex((i) => i + 1);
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

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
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
          <div className="flex h-full min-h-0 flex-col items-center justify-start rounded-2xl border border-gray-200 bg-white p-2 shadow sm:p-4">
            <div
              className="grid aspect-square w-full max-w-[min(100%,72vh)] gap-1 sm:gap-1.5"
              style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))` }}
            >
              {task.cells.map((value, idx) => {
                const isFound = found.has(value);
                const isWrong = wrongCell === value;
                let border = "2px solid #D1D5DB";
                let background = "#F8F9FA";
                let color = "#0f172a";

                if (isFound) {
                  border = "2px solid #10b981";
                  background = "#BDFBDE";
                } else if (isWrong) {
                  border = "2px solid #ef4444";
                  background = "#FFD6D6";
                }

                return (
                  <button
                    key={`${task.id}-${idx}-${value}`}
                    type="button"
                    onClick={() => handleCellClick(value)}
                    disabled={readyToProceed || isFound}
                    className="flex items-center justify-center rounded-lg font-bold"
                    style={{
                      border,
                      background,
                      color,
                      fontSize: "clamp(1rem, 4.2vw, 1.75rem)",
                      cursor: readyToProceed || isFound ? "default" : "pointer",
                      boxSizing: "border-box",
                    }}
                    aria-label={`Число ${value}`}
                  >
                    {value}
                  </button>
                );
              })}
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
