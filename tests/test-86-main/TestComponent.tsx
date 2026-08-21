"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  ANSWER_OPTIONS,
  INSTRUCTION,
  MAX_ATTEMPTS,
  MAX_LISTENS_PER_ATTEMPT,
  pickRandomPhrase,
  tasks,
  type AnswerOption,
  type Phrase,
} from "./tasks-data";

const FEEDBACK_MS = 900;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test86Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [currentPhrase, setCurrentPhrase] = useState<Phrase | null>(null);
  const [attempt, setAttempt] = useState(1);
  const [listenCountThisAttempt, setListenCountThisAttempt] = useState(0);
  const [choicesLocked, setChoicesLocked] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [buttonFeedback, setButtonFeedback] = useState<{
    answer: AnswerOption;
    kind: "correct" | "incorrect";
  } | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const resetRound = useCallback(() => {
    if (!task) return;
    setCurrentPhrase(pickRandomPhrase(task));
    setAttempt(1);
    setListenCountThisAttempt(0);
    setChoicesLocked(false);
    setReadyToProceed(false);
    setButtonFeedback(null);
  }, [task]);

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

  const speak = async () => {
    if (
      !currentPhrase ||
      isPlaying ||
      listenCountThisAttempt >= MAX_LISTENS_PER_ATTEMPT ||
      readyToProceed
    ) {
      return;
    }
    setListenCountThisAttempt((c) => c + 1);

    const audio = audioRef.current;
    const src = `/tests/${config.id}/media/audio/${currentPhrase.audio || "placeholder.mp3"}`;
    if (audio) {
      try {
        setIsPlaying(true);
        audio.pause();
        audio.currentTime = 0;
        audio.src = src;
        const clear = () => setIsPlaying(false);
        audio.addEventListener("ended", clear, { once: true });
        audio.addEventListener("error", clear, { once: true });
        await audio.play();
        return;
      } catch {
        setIsPlaying(false);
      }
    }

    if (typeof window === "undefined" || !window.speechSynthesis) return;
    setIsPlaying(true);
    const u = new SpeechSynthesisUtterance(currentPhrase.phrase);
    u.lang = "ru-RU";
    u.rate = 0.8;
    u.onend = () => setIsPlaying(false);
    u.onerror = () => setIsPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  const startNextAttempt = useCallback(() => {
    setAttempt(2);
    setListenCountThisAttempt(0);
    setChoicesLocked(false);
    setButtonFeedback(null);
  }, []);

  const handleAnswer = (answer: AnswerOption) => {
    if (!currentPhrase || listenCountThisAttempt < 1 || choicesLocked || readyToProceed || isPlaying) return;

    setChoicesLocked(true);

    if (answer === currentPhrase.answer) {
      setButtonFeedback({ answer, kind: "correct" });
      setCorrectCount((c) => c + 1);
      window.setTimeout(() => {
        setButtonFeedback(null);
        setReadyToProceed(true);
      }, FEEDBACK_MS);
      return;
    }

    setButtonFeedback({ answer, kind: "incorrect" });

    if (attempt < MAX_ATTEMPTS) {
      window.setTimeout(() => {
        startNextAttempt();
      }, FEEDBACK_MS);
      return;
    }

    setIncorrectCount((c) => c + 1);
    window.setTimeout(() => {
      setButtonFeedback(null);
      setReadyToProceed(true);
    }, FEEDBACK_MS);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx))));
    setReadyToProceed(false);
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

  if (!task || !currentPhrase) return null;

  const listenDisabled =
    isPlaying || listenCountThisAttempt >= MAX_LISTENS_PER_ATTEMPT || readyToProceed;
  const answersDisabled =
    listenCountThisAttempt < 1 || choicesLocked || readyToProceed || isPlaying;
  const listenGlowActive = isPlaying && !readyToProceed;

  const getAnswerStyle = (option: AnswerOption) => {
    const isFeedback = buttonFeedback?.answer === option;
    if (isFeedback && buttonFeedback.kind === "correct") {
      return {
        border: "2px solid #10b981",
        background: "#BDFBDE",
        color: "#0f172a",
      };
    }
    if (isFeedback && buttonFeedback.kind === "incorrect") {
      return {
        border: "2px solid #ef4444",
        background: "#FFD6D6",
        color: "#0f172a",
      };
    }
    return {
      border: "2px solid #D1D5DB",
      background: "#F8F9FA",
      color: "#0f172a",
    };
  };

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-100">
      <audio ref={audioRef} />
      <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
        <style>{`
          @keyframes listenGlow {
            0% {
              background-color: #22c55e;
              box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
              filter: saturate(1) brightness(1);
              transform: scale(1);
            }
            50% {
              background-color: #15803d;
              box-shadow: 0 0 0 14px rgba(34, 197, 94, 0.35);
              filter: saturate(1.6) brightness(1.15);
              transform: scale(1.04);
            }
            100% {
              background-color: #22c55e;
              box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
              filter: saturate(1) brightness(1);
              transform: scale(1);
            }
          }
        `}</style>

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
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(1.1rem,3vw,1.75rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div className="shrink-0">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow sm:p-6">
            <div className="flex flex-col items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={speak}
                disabled={listenDisabled}
                className={[
                  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-white sm:gap-3 sm:px-8 sm:py-3 sm:text-lg",
                  listenDisabled ? "cursor-not-allowed bg-green-400 opacity-70" : "bg-green-500 hover:bg-green-600",
                  listenGlowActive ? "cursor-wait" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={
                  listenGlowActive
                    ? {
                        animation: "listenGlow 1.2s ease-in-out infinite",
                        willChange: "transform, filter, box-shadow, background-color",
                      }
                    : undefined
                }
                aria-label="Послушайте"
                aria-busy={isPlaying}
              >
                <span>Послушайте</span>
                <span aria-hidden className="text-xl sm:text-2xl">
                  🔊
                </span>
              </button>

              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                {ANSWER_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleAnswer(option)}
                    disabled={answersDisabled}
                    style={{
                      ...getAnswerStyle(option),
                      borderRadius: 16,
                      minHeight: 72,
                      padding: "12px 10px",
                      fontWeight: 700,
                      fontSize: "clamp(1.1rem, 3.5vw, 1.5rem)",
                      letterSpacing: "0.04em",
                      cursor: answersDisabled ? "not-allowed" : "pointer",
                      opacity: answersDisabled && buttonFeedback?.answer !== option ? 0.65 : 1,
                      transition: "all 0.15s ease",
                      boxSizing: "border-box",
                      width: "100%",
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div className="text-sm text-slate-600 sm:text-base">
                Попытка {attempt} из {MAX_ATTEMPTS}
              </div>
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
