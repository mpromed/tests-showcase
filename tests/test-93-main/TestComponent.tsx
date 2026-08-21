"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  FEEDBACK_MS,
  TASKS,
  buildShuffledQueue,
  getInstruction,
  isCorrectGroupAnswer,
  type QueueItem,
} from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test93Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [hasHeard, setHasHeard] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [listenGlowActive, setListenGlowActive] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<string | null>(null);
  const [feedbackKind, setFeedbackKind] = useState<"correct" | "incorrect" | null>(null);
  const [answersLocked, setAnswersLocked] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const task = TASKS[taskIndex];
  const current = queue[wordIndex] ?? null;
  const isLastTask = taskIndex >= TASKS.length - 1;
  const instruction = task ? getInstruction(task) : "Выберите";

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setIsPlaying(false);
    setListenGlowActive(false);
  }, []);

  const resetWord = useCallback(() => {
    clearFeedbackTimer();
    stopAudio();
    setHasHeard(false);
    setFeedbackTarget(null);
    setFeedbackKind(null);
    setAnswersLocked(false);
  }, [clearFeedbackTimer, stopAudio]);

  const startTask = useCallback(
    (idx: number) => {
      const nextTask = TASKS[idx];
      if (!nextTask) return;
      setQueue(buildShuffledQueue(nextTask));
      setWordIndex(0);
      setReadyToProceed(false);
      resetWord();
    },
    [resetWord],
  );

  useEffect(() => {
    startTask(taskIndex);
  }, [taskIndex, startTask]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(
    () => () => {
      clearFeedbackTimer();
      stopAudio();
    },
    [clearFeedbackTimer, stopAudio],
  );

  const advanceAfterAnswer = useCallback((hadError: boolean) => {
    if (hadError) setIncorrectCount((c) => c + 1);
    else setCorrectCount((c) => c + 1);

    clearFeedbackTimer();
    setFeedbackTarget(null);
    setFeedbackKind(null);
    setAnswersLocked(false);

    if (wordIndex >= queue.length - 1) {
      setReadyToProceed(true);
      stopAudio();
      return;
    }

    setWordIndex((i) => i + 1);
    setHasHeard(false);
    stopAudio();
  }, [wordIndex, queue.length, clearFeedbackTimer, stopAudio]);

  const handleListen = async () => {
    if (!current || answersLocked || readyToProceed) return;

    const finish = () => {
      setIsPlaying(false);
      setListenGlowActive(false);
      setHasHeard(true);
    };

    const speakFallback = () => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        finish();
        return;
      }
      setIsPlaying(true);
      setListenGlowActive(true);
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(current.word);
      u.lang = "ru-RU";
      u.rate = 0.85;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    };

    const audio = audioRef.current;
    const src = `/tests/${config.id}/media/audio/${current.audio}`;
    if (audio) {
      try {
        setIsPlaying(true);
        setListenGlowActive(true);
        audio.pause();
        audio.currentTime = 0;
        audio.src = src;

        const onEnded = () => {
          // Пустые mp3-заглушки могут «закончиться» без звука — тогда озвучиваем слово.
          if (!Number.isFinite(audio.duration) || audio.duration < 0.05) {
            speakFallback();
            return;
          }
          finish();
        };
        const onError = () => {
          audio.removeEventListener("ended", onEnded);
          speakFallback();
        };

        audio.addEventListener("ended", onEnded, { once: true });
        audio.addEventListener("error", onError, { once: true });
        await audio.play();
        return;
      } catch {
        speakFallback();
        return;
      }
    }

    speakFallback();
  };

  const handleAnswer = (selectedTargetWord: string) => {
    if (!task || !current || answersLocked || readyToProceed || !hasHeard) return;

    // Правильно: произнесённое word входит в words объекта с этим targetWord
    const ok = isCorrectGroupAnswer(task, current.word, selectedTargetWord);

    setAnswersLocked(true);
    setFeedbackTarget(selectedTargetWord);
    setFeedbackKind(ok ? "correct" : "incorrect");
    stopAudio();

    clearFeedbackTimer();
    feedbackTimerRef.current = window.setTimeout(() => {
      advanceAfterAnswer(!ok);
    }, FEEDBACK_MS);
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

  const listenDisabled = answersLocked || readyToProceed || !current;
  const answersDisabled = answersLocked || readyToProceed || !hasHeard || !current;

  const getButtonStyle = (label: string) => {
    if (feedbackTarget === label && feedbackKind === "correct") {
      return {
        border: "3px solid #10b981",
        background: "#BDFBDE",
        color: "#0f172a",
      };
    }
    if (feedbackTarget === label && feedbackKind === "incorrect") {
      return {
        border: "3px solid #ef4444",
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
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <audio ref={audioRef} />
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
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
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {TASKS.length}
              {queue.length > 0 ? ` · слово ${Math.min(wordIndex + 1, queue.length)}/${queue.length}` : ""}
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
            {instruction}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col items-center rounded-2xl border border-gray-200 bg-white p-3 shadow sm:p-5">
            <button
              type="button"
              onClick={handleListen}
              disabled={listenDisabled}
              className={[
                "mb-4 inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-white sm:mb-6 sm:gap-3 sm:px-8 sm:py-3 sm:text-lg",
                listenDisabled ? "cursor-not-allowed bg-green-400 opacity-70" : "bg-green-500 hover:bg-green-600",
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

            <div className="grid w-full max-w-3xl flex-1 grid-cols-1 content-start gap-3 sm:grid-cols-2 sm:gap-4">
              {task.buttons.map((button) => (
                <button
                  key={button.targetWord}
                  type="button"
                  onClick={() => handleAnswer(button.targetWord)}
                  disabled={answersDisabled}
                  style={{
                    ...getButtonStyle(button.targetWord),
                    borderRadius: 16,
                    minHeight: "clamp(88px, 18vh, 140px)",
                    padding: "16px 12px",
                    fontWeight: 700,
                    fontSize: "clamp(1.05rem, 3.2vw, 1.6rem)",
                    letterSpacing: "0.02em",
                    cursor: answersDisabled ? "not-allowed" : "pointer",
                    opacity: answersDisabled && feedbackTarget !== button.targetWord ? 0.7 : 1,
                    transition: "all 0.15s ease",
                    boxSizing: "border-box",
                    width: "100%",
                  }}
                >
                  {button.targetWord}
                </button>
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
