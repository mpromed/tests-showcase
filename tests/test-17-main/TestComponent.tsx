"use client";

import { useState, useEffect, useRef } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { tasks, type Task } from "./tasks-data";

/** Слот банка по индексу: скрываем первые N копий слога слева направо, если он уже N раз поставлен */
function isBankSlotVisible(task: Task, filled: (string | null)[], bankIndex: number) {
  const s = task.syllables[bankIndex];
  const usedCount = filled.filter((b) => b === s).length;
  const indices = task.syllables
    .map((syl, j) => (syl === s ? j : -1))
    .filter((j) => j >= 0);
  const rank = indices.indexOf(bankIndex);
  return rank >= usedCount;
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function Test17Main({ config, onComplete }: TestComponentProps) {
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [selectedSyllable, setSelectedSyllable] = useState<string | null>(null);
  const [selectedBlankIndex, setSelectedBlankIndex] = useState<number | null>(null);
  const [filledBlanks, setFilledBlanks] = useState<(string | null)[]>([]);
  const [correctWords, setCorrectWords] = useState<boolean[]>([]);
  const [errorFlash, setErrorFlash] = useState<{ syllable?: boolean; blank?: number } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [taskHadError, setTaskHadError] = useState(false);
  /** Все пропуски задания заполнены; ждём «Дальше» или «Завершить» */
  const [readyToProceed, setReadyToProceed] = useState(false);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  const currentTask = tasks[currentTaskIndex];
  const isLastTask = currentTaskIndex >= tasks.length - 1;

  useEffect(() => {
    if (currentTask) {
      const wordCount = currentTask.words.length;
      setFilledBlanks(Array(wordCount).fill(null));
      setCorrectWords(Array(wordCount).fill(false));
      setSelectedSyllable(null);
      setSelectedBlankIndex(null);
      setTaskHadError(false);
      setReadyToProceed(false);
    }
  }, [currentTask]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const checkMatch = (syllable: string, blankIndex: number) => {
    if (!currentTask) return;
    const isCorrect = currentTask.words[blankIndex].correctSyllable === syllable;
    if (isCorrect) {
      const newFilled = [...filledBlanks];
      newFilled[blankIndex] = syllable;
      setFilledBlanks(newFilled);
      const newCorrect = [...correctWords];
      newCorrect[blankIndex] = true;
      setCorrectWords(newCorrect);
      setSelectedSyllable(null);
      setSelectedBlankIndex(null);
      if (newFilled.every((b) => b !== null)) {
        if (taskHadError) setErrorCount((c) => c + 1);
        else setCorrectCount((c) => c + 1);
        setReadyToProceed(true);
      }
    } else {
      setTaskHadError(true);
      setErrorFlash({ syllable: true, blank: blankIndex });
      setTimeout(() => {
        setErrorFlash(null);
        setSelectedSyllable(null);
        setSelectedBlankIndex(null);
      }, 1000);
    }
  };

  const handleSyllableClick = (syllable: string) => {
    if (readyToProceed) return;
    if (selectedBlankIndex !== null) checkMatch(syllable, selectedBlankIndex);
    else setSelectedSyllable(syllable);
  };

  const handleBlankClick = (index: number) => {
    if (readyToProceed) return;
    if (filledBlanks[index]) return;
    if (selectedSyllable) checkMatch(selectedSyllable, index);
    else setSelectedBlankIndex(index);
  };

  const handleNextTask = () => {
    if (isLastTask) return;
    setReadyToProceed(false);
    setCurrentTaskIndex((i) => i + 1);
  };

  const handleFinish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount,
      incorrectCount: errorCount,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  };

  if (!currentTask) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        {/* Шапка как в test-02-main */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={currentTaskIndex}
              onChange={(e) => setCurrentTaskIndex(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {currentTask.id} из {tasks.length}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {errorCount}</span>
            <span className="font-mono">{formatTime(Math.floor(elapsedMs / 1000))}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Вставьте слог
          </div>
        </div>

        <div className="rounded-xl bg-white p-6 shadow md:p-8">
          <div className="mb-8 flex flex-wrap justify-center gap-4">
            {currentTask.syllables.map((syl, bankIndex) => {
              if (!isBankSlotVisible(currentTask, filledBlanks, bankIndex)) return null;
              const isSelected = selectedSyllable === syl;
              const hasError = errorFlash?.syllable && selectedSyllable === syl;
              const bankBlankPicked = selectedBlankIndex !== null;
              return (
                <button
                  key={bankIndex}
                  type="button"
                  disabled={readyToProceed}
                  onClick={() => handleSyllableClick(syl)}
                  className={[
                    "min-w-[100px] rounded-xl px-6 py-4 text-2xl font-bold",
                    readyToProceed && "cursor-not-allowed opacity-50",
                    hasError && "!border-2 !border-solid !border-red-500 bg-red-50",
                    !readyToProceed && !hasError && isSelected && "!border-2 !border-solid !border-green-500 bg-green-50",
                    !readyToProceed && !hasError && !isSelected && bankBlankPicked && "!border-2 !border-solid !border-sky-300 bg-sky-50",
                    !readyToProceed && !hasError && !isSelected && !bankBlankPicked && "!border-2 !border-solid !border-gray-300 hover:!border-indigo-400",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {syl}
                </button>
              );
            })}
          </div>
          <div className="space-y-4">
            {currentTask.words.map((word, idx) => {
              const isCorrect = correctWords[idx];
              const hasError = errorFlash?.blank === idx;
              const showBlueBorder =
                filledBlanks[idx] === null &&
                !hasError &&
                (selectedBlankIndex === idx || selectedSyllable !== null);
              return (
                <div
                  key={idx}
                  className={`rounded-xl border-2 p-4 ${isCorrect ? "border-green-500 bg-green-50" : ""} ${hasError ? "border-red-500 bg-red-50" : ""} ${!isCorrect && !hasError ? "border-gray-200" : ""}`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xl">
                    {isCorrect && filledBlanks[idx] ? (
                      <span className="px-1 py-2 text-2xl font-bold text-slate-900">
                        {word.text.split("__")[0]}
                        {filledBlanks[idx]}
                      </span>
                    ) : (
                      <>
                        <span
                          className={[
                            "inline-flex min-w-[80px] items-center justify-center rounded-xl border-2 border-solid px-4 py-2 font-bold",
                            "border-gray-300 bg-white",
                          ].join(" ")}
                        >
                          {word.text.split("__")[0]}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleBlankClick(idx)}
                          disabled={filledBlanks[idx] !== null || readyToProceed}
                          className={[
                            "min-w-[80px] rounded-xl px-4 py-2 font-bold",
                            hasError && "!border-2 !border-solid !border-red-500 bg-red-50",
                            showBlueBorder && "!border-2 !border-solid !border-sky-500 bg-white",
                            filledBlanks[idx] === null && !hasError && !showBlueBorder && "!border-2 !border-solid !border-gray-300 hover:!border-indigo-400",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {filledBlanks[idx] ?? "__"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {readyToProceed ? (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={isLastTask ? handleFinish : handleNextTask}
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
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
