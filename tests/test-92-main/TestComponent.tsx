"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  TASKS,
  clockHandAngles,
  findCorrectDialIndex,
  isCorrectDial,
  type DialStatus,
} from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function AnalogClock({
  time,
  status,
  disabled,
  onClick,
}: {
  time: string;
  status: DialStatus;
  disabled: boolean;
  onClick: () => void;
}) {
  const { hourDeg, minuteDeg } = clockHandAngles(time);
  const cx = 50;
  const cy = 50;

  let border = "2px solid #cbd5e1";
  let background = "#ffffff";
  let boxShadow = "0 2px 8px rgba(15,23,42,0.08)";

  if (status === "correct") {
    border = "3px solid #10b981";
    background = "#BDFBDE";
    boxShadow = "0 0 0 3px rgba(16,185,129,0.25), 0 4px 12px rgba(16,185,129,0.2)";
  } else if (status === "incorrect") {
    border = "3px solid #ef4444";
    background = "#FFD6D6";
    boxShadow = "0 0 0 3px rgba(239,68,68,0.25), 0 4px 12px rgba(239,68,68,0.2)";
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Аналоговые часы"
      className="relative aspect-square shrink-0 rounded-full p-0 transition-[transform,box-shadow] duration-150 enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:cursor-default"
      style={{
        width: "min(28vw, 22vh, 160px)",
        height: "min(28vw, 22vh, 160px)",
        border,
        background,
        boxShadow,
        boxSizing: "border-box",
      }}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
        <circle cx={cx} cy={cy} r={46} fill="transparent" stroke="#94a3b8" strokeWidth={1.5} />
        {Array.from({ length: 12 }, (_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const outer = 42;
          const inner = i % 3 === 0 ? 34 : 37;
          return (
            <line
              key={i}
              x1={cx + Math.sin(angle) * inner}
              y1={cy - Math.cos(angle) * inner}
              x2={cx + Math.sin(angle) * outer}
              y2={cy - Math.cos(angle) * outer}
              stroke="#64748b"
              strokeWidth={i % 3 === 0 ? 2.2 : 1.2}
              strokeLinecap="round"
            />
          );
        })}
        <line
          x1={cx}
          y1={cy}
          x2={cx + Math.sin((hourDeg * Math.PI) / 180) * 24}
          y2={cy - Math.cos((hourDeg * Math.PI) / 180) * 24}
          stroke="#0f172a"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <line
          x1={cx}
          y1={cy}
          x2={cx + Math.sin((minuteDeg * Math.PI) / 180) * 34}
          y2={cy - Math.cos((minuteDeg * Math.PI) / 180) * 34}
          stroke="#1e293b"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={2.8} fill="#0f172a" />
      </svg>
    </button>
  );
}

export default function Test92Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [attempt, setAttempt] = useState(1);
  const [dialStatus, setDialStatus] = useState<[DialStatus, DialStatus, DialStatus]>([
    "none",
    "none",
    "none",
  ]);
  const [locked, setLocked] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const taskHadErrorRef = useRef(false);

  const task = TASKS[taskIndex];
  const isLastTask = taskIndex >= TASKS.length - 1;

  const resetRound = useCallback(() => {
    setAttempt(1);
    setDialStatus(["none", "none", "none"]);
    setLocked(false);
    setReadyToProceed(false);
    taskHadErrorRef.current = false;
  }, []);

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

  const finishRound = useCallback((hadError: boolean) => {
    setLocked(true);
    setReadyToProceed(true);
    if (hadError) setIncorrectCount((c) => c + 1);
    else setCorrectCount((c) => c + 1);
  }, []);

  const handleDialClick = (index: number) => {
    if (!task || locked || readyToProceed) return;
    if (dialStatus[index] !== "none") return;

    const ok = isCorrectDial(task, index);

    if (ok) {
      const next: [DialStatus, DialStatus, DialStatus] = [...dialStatus];
      next[index] = "correct";
      setDialStatus(next);
      finishRound(taskHadErrorRef.current);
      return;
    }

    taskHadErrorRef.current = true;

    if (attempt === 1) {
      const next: [DialStatus, DialStatus, DialStatus] = [...dialStatus];
      next[index] = "incorrect";
      setDialStatus(next);
      setAttempt(2);
      return;
    }

    const correctIdx = findCorrectDialIndex(task);
    const next: [DialStatus, DialStatus, DialStatus] = [...dialStatus];
    next[index] = "incorrect";
    next[correctIdx] = "correct";
    setDialStatus(next);
    finishRound(true);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    setReadyToProceed(false);
    if (taskIndex < TASKS.length - 1) {
      setTaskIndex((i) => i + 1);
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

  if (!task) return null;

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
          <div className="flex h-full min-h-0 flex-col items-center rounded-2xl border border-gray-200 bg-white p-3 shadow sm:p-5">
            <div
              className="mb-4 shrink-0 font-mono font-bold tracking-wide text-slate-900 sm:mb-5"
              style={{ fontSize: "clamp(1.75rem, 6vw, 3rem)" }}
            >
              {task.targetTime}
            </div>

            <div className="flex w-full max-w-3xl shrink-0 flex-wrap items-center justify-center gap-3 sm:gap-5 md:gap-8">
              {task.dialTimes.slice(0, 3).map((time, index) => (
                <AnalogClock
                  key={`${task.id}-${index}-${time}`}
                  time={time}
                  status={dialStatus[index] ?? "none"}
                  disabled={locked || dialStatus[index] !== "none"}
                  onClick={() => handleDialClick(index)}
                />
              ))}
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
