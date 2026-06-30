"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { TASKS, VOWELS } from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function wordTypography(word: string) {
  const len = (word ?? "").length;
  const letterSpacingEm =
    len <= 3 ? 0.30 :
    len <= 4 ? 0.22 :
    len <= 5 ? 0.15 :
    len <= 6 ? 0.11 :
    len <= 8 ? 0.08 : 0.06;

  const fontSizeClass =
    len <= 4 ? "text-[clamp(1.1rem,3.2vw,2.75rem)]" :
    len <= 6 ? "text-[clamp(1rem,2.8vw,2.25rem)]" :
    len <= 8 ? "text-[clamp(0.95rem,2.4vw,2rem)]" : "text-[clamp(0.85rem,2vw,1.75rem)]";

  return { letterSpacingEm, fontSizeClass };
}

export default function Test13Main({ config, onComplete }: TestComponentProps) {
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [incorrectAnswers, setIncorrectAnswers] = useState(0);
  const [selectedLetter, setSelectedLetter] = useState<{ wordIndex: number; letterIndex: number } | null>(null);
  const [selectedVowel, setSelectedVowel] = useState<string | null>(null);
  const [correctedWords, setCorrectedWords] = useState<string[]>([]);
  const [wordStates, setWordStates] = useState<("normal" | "correct" | "incorrect")[]>([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);

  const tasks = TASKS;
  const wordsToShow = useMemo(() => (level === 1 ? 2 : level === 2 ? 3 : 4), [level]);
  const currentTask = tasks[currentTaskIndex];

  useEffect(() => {
    if (!currentTask) return;
    setCorrectedWords([...currentTask.incorrect.slice(0, wordsToShow)]);
    setWordStates(new Array(wordsToShow).fill("normal"));
    setSelectedLetter(null);
    setSelectedVowel(null);
    setShowSuccess(false);
    setReadyToProceed(false);
  }, [currentTaskIndex, currentTask, wordsToShow]);

  useEffect(() => {
    // reset when level changes
    setCurrentTaskIndex(0);
    setSelectedLetter(null);
    setSelectedVowel(null);
    setShowSuccess(false);
    setReadyToProceed(false);
  }, [level]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;

    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const applyAttempt = (wordIndex: number, letterIndex: number, chosenVowel: string) => {
    const currentWord = correctedWords[wordIndex];
    const incorrectLetter = currentWord[letterIndex];
    const correctLetter = currentTask.corrections[incorrectLetter];
    if (chosenVowel === correctLetter) {
      const newCorrected = [...correctedWords];
      newCorrected[wordIndex] = currentWord.split("").map((char, idx) => (idx === letterIndex ? chosenVowel : char)).join("");
      setCorrectedWords(newCorrected);
      setCorrectAnswers((c) => c + 1);
      const newStates = [...wordStates];
      newStates[wordIndex] = "correct";
      setWordStates(newStates);
      const allCorrect = newCorrected.every((w, i) => w === currentTask.words[i]);
      if (allCorrect) {
        setShowSuccess(true);
        window.setTimeout(() => {
          setShowSuccess(false);
          setReadyToProceed(true);
        }, 900);
      }
    } else {
      setIncorrectAnswers((c) => c + 1);
      const newStates = [...wordStates];
      newStates[wordIndex] = "incorrect";
      setWordStates(newStates);
      setTimeout(() => {
        setWordStates((s) => s.map((v, i) => (i === wordIndex ? "normal" : v)));
      }, 1000);
    }
    setSelectedLetter(null);
    setSelectedVowel(null);
  };

  const handleLetterClick = (wordIndex: number, letterIndex: number) => {
    const letter = correctedWords[wordIndex]?.[letterIndex];
    const isIncorrect = !!currentTask?.corrections[letter];
    if (selectedVowel) {
      if (isIncorrect) applyAttempt(wordIndex, letterIndex, selectedVowel);
      else setSelectedVowel(null);
    } else {
      if (isIncorrect) setSelectedLetter({ wordIndex, letterIndex });
      else setSelectedLetter(null);
    }
  };

  const handleVowelClick = (vowel: string) => {
    if (selectedLetter) applyAttempt(selectedLetter.wordIndex, selectedLetter.letterIndex, vowel);
    else setSelectedVowel(vowel);
  };

  const finishTest = () => {
    if (completedRef.current) return;
    completedRef.current = true;

    const completedAt = new Date().toISOString();
    const startedAt = startedAtIsoRef.current || new Date().toISOString();

    const result: TestResult = {
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount: correctAnswers,
      incorrectCount: incorrectAnswers,
      startedAt,
      completedAt,
    };

    onComplete(result);
  };

  const handleNextTask = () => {
    if (currentTaskIndex >= tasks.length - 1) return;
    setCurrentTaskIndex((i) => i + 1);
  };

  if (isCompleted) {
    return (
      <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
        <div className="flex items-center justify-center">
          <div className="bg-white rounded-2xl p-8 text-center max-w-md shadow-lg">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Упражнение завершено!</h2>
            <p className="text-gray-600 mb-4">
              Верных: {correctAnswers} · Неверных: {incorrectAnswers} · Время: {formatTime(elapsedMs)}
            </p>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Завершить тест
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentTask) return null;

  const isVowelPanelVisible = selectedLetter !== null || selectedVowel !== null;
  const isLastTask = currentTaskIndex === tasks.length - 1;

  const cardsGridClass =
    wordsToShow === 4
      ? "grid-cols-2 grid-rows-2"
      : wordsToShow === 3
        ? "grid-cols-3"
        : "grid-cols-2";

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as 1 | 2 | 3)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
            >
              <option value={1}>Уровень 1</option>
              <option value={2}>Уровень 2</option>
              <option value={3}>Уровень 3</option>
            </select>
            <select
              value={currentTaskIndex}
              onChange={(e) => setCurrentTaskIndex(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
            >
              {tasks.map((_, idx) => (
                <option key={idx} value={idx}>
                  Задание {idx + 1}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {currentTaskIndex + 1} из {tasks.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-sm font-semibold text-green-600 sm:text-base">✓ {correctAnswers}</span>
            <span className="text-sm font-semibold text-red-600 sm:text-base">✗ {incorrectAnswers}</span>
            <span className="font-mono text-sm sm:text-base">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-6 sm:py-2 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 text-center sm:mb-2">
          <div className="text-base font-medium leading-tight text-slate-900 sm:text-xl md:text-2xl">
            ИСПРАВИТЬ ОШИБКУ
          </div>
          <div className="text-xs font-semibold text-slate-600 sm:text-sm">Исправьте ошибку в слове</div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:gap-3">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className={`grid min-h-0 flex-1 gap-1.5 sm:gap-2 md:gap-3 ${cardsGridClass}`}>
              {currentTask.words.slice(0, wordsToShow).map((word, wordIndex) => (
                <div key={wordIndex} className="flex min-h-0 min-w-0 flex-col gap-1 sm:gap-1.5">
                  <div className="min-h-0 flex-1 overflow-hidden rounded-lg bg-gray-100 shadow-md">
                    <img
                      src={currentTask.images[wordIndex] || "/placeholder.svg"}
                      alt=""
                      className="h-full w-full object-contain bg-white"
                    />
                  </div>
                  <div className="flex shrink-0 justify-center">
                    {wordStates[wordIndex] === "correct" ? (
                      <div className="inline-flex h-10 w-full max-w-full items-center justify-center rounded-xl border-2 border-green-500 bg-green-50 px-2 sm:h-12 sm:rounded-2xl sm:px-4 md:h-14">
                        <span
                          className={[
                            "w-full text-center font-medium text-slate-900",
                            "whitespace-nowrap leading-tight",
                            wordTypography(correctedWords[wordIndex] ?? "").fontSizeClass,
                          ].join(" ")}
                          style={{
                            letterSpacing: `${wordTypography(correctedWords[wordIndex] ?? "").letterSpacingEm}em`,
                          }}
                        >
                          {correctedWords[wordIndex] ?? ""}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={[
                          "inline-flex h-10 w-full max-w-full items-center justify-center overflow-hidden rounded-xl border-2 px-1 sm:h-12 sm:rounded-2xl sm:px-2 md:h-14",
                          "gap-0.5 bg-transparent",
                          wordStates[wordIndex] === "incorrect" ? "border-red-500" : "",
                          wordStates[wordIndex] === "normal" ? "border-sky-400" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {correctedWords[wordIndex]?.split("").map((letter, letterIndex) => {
                          const isIncorrect = !!currentTask.corrections[letter];
                          const isSelected =
                            selectedLetter?.wordIndex === wordIndex && selectedLetter?.letterIndex === letterIndex;
                          return (
                            <button
                              key={letterIndex}
                              type="button"
                              onClick={() => handleLetterClick(wordIndex, letterIndex)}
                              className={[
                                "flex h-full min-w-[1.75rem] flex-1 select-none items-center justify-center font-medium text-slate-900",
                                "text-[clamp(1rem,3vw,2.25rem)]",
                                isSelected ? "bg-sky-100" : "bg-rose-50",
                                isIncorrect ? "cursor-pointer" : "cursor-default",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                            >
                              {letter}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {readyToProceed ? (
              <div className="mt-1 flex shrink-0 justify-center sm:mt-2">
                <button
                  type="button"
                  onClick={isLastTask ? finishTest : handleNextTask}
                  className="transition-[filter] hover:brightness-95 active:brightness-90"
                  style={{
                    height: 42,
                    minWidth: 200,
                    padding: "0 24px",
                    borderRadius: 999,
                    background: "#10b981",
                    color: "#ffffff",
                    fontWeight: 400,
                    fontSize: 18,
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

          <div className="shrink-0 lg:w-36 xl:w-40">
            <div
              className={[
                "rounded-xl border-2 p-2 sm:p-3",
                isVowelPanelVisible
                  ? "border-blue-200 bg-blue-50 ring-2 ring-blue-500"
                  : "border-gray-200 bg-white",
              ].join(" ")}
            >
              <h3 className="mb-2 text-center text-sm font-medium sm:mb-3 sm:text-base">Гласные</h3>
              <div className="grid grid-cols-6 gap-1 sm:grid-cols-2 sm:gap-1.5">
                {VOWELS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleVowelClick(v)}
                    className={[
                      "h-8 rounded border font-bold sm:h-9",
                      selectedVowel === v
                        ? "bg-purple-100 ring-2 ring-purple-500"
                        : "border-gray-300 hover:bg-gray-50",
                    ].join(" ")}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {showSuccess ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
          </div>
        ) : null}
      </div>
      <div className="h-[2%] shrink-0" aria-hidden />
    </div>
  );
}
