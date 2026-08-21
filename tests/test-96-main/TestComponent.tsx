"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { FEEDBACK_MS, INSTRUCTION, TASKS, isCorrectAnswer } from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test96Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [hasHeard, setHasHeard] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [listenGlowActive, setListenGlowActive] = useState(false);
  const [answersLocked, setAnswersLocked] = useState(false);
  const [feedback, setFeedback] = useState<{ answer: string; kind: "correct" | "incorrect" } | null>(
    null,
  );
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const playTokenRef = useRef(0);
  const speakTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const task = TASKS[taskIndex];
  const question = task?.questions[questionIndex] ?? null;
  const isLastTask = taskIndex >= TASKS.length - 1;

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const clearPlaybackTimers = useCallback(() => {
    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    playTokenRef.current += 1;
    clearPlaybackTimers();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setIsPlaying(false);
    setListenGlowActive(false);
  }, [clearPlaybackTimers]);

  const resetRound = useCallback(() => {
    clearFeedbackTimer();
    stopPlayback();
    setQuestionIndex(0);
    setHasHeard(false);
    setAnswersLocked(false);
    setFeedback(null);
    setReadyToProceed(false);
  }, [clearFeedbackTimer, stopPlayback]);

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

  useEffect(
    () => () => {
      clearFeedbackTimer();
      stopPlayback();
    },
    [clearFeedbackTimer, stopPlayback],
  );

  const handleListen = async () => {
    if (!task || readyToProceed || isPlaying) return;

    const token = ++playTokenRef.current;
    clearPlaybackTimers();
    setIsPlaying(true);
    setListenGlowActive(true);

    const finish = () => {
      if (token !== playTokenRef.current) return;
      clearPlaybackTimers();
      setIsPlaying(false);
      setListenGlowActive(false);
      setHasHeard(true);
    };

    const estimatedMs = Math.min(90_000, Math.max(4_000, task.text.length * 70));

    const speakText = () => {
      if (token !== playTokenRef.current) return;

      if (typeof window === "undefined" || !window.speechSynthesis) {
        safetyTimerRef.current = window.setTimeout(finish, estimatedMs);
        return;
      }

      const startUtterance = () => {
        if (token !== playTokenRef.current) return;
        window.speechSynthesis.cancel();
        const startedAt = Date.now();
        const u = new SpeechSynthesisUtterance(task.text);
        u.lang = "ru-RU";
        u.rate = 0.9;
        u.onend = () => {
          // Chrome иногда вызывает onend сразу после speak()
          if (Date.now() - startedAt < Math.min(2_500, estimatedMs * 0.35)) return;
          finish();
        };
        u.onerror = () => {
          if (Date.now() - startedAt < 400) return;
          finish();
        };
        window.speechSynthesis.speak(u);
        safetyTimerRef.current = window.setTimeout(finish, estimatedMs + 2_000);
      };

      // cancel() сразу после speak() в Chrome иногда сразу вызывает onend
      speakTimerRef.current = window.setTimeout(startUtterance, 80);
    };

    const audio = audioRef.current;
    const src = `/tests/${config.id}/media/audio/${task.audio}`;
    if (!audio) {
      speakText();
      return;
    }

    const isStubAudio = () => !Number.isFinite(audio.duration) || audio.duration < 0.2;

    const onMeta = () => {
      if (token !== playTokenRef.current) return;
      if (isStubAudio()) {
        audio.pause();
        speakText();
      }
    };
    const onEnded = () => {
      if (token !== playTokenRef.current) return;
      if (isStubAudio()) {
        speakText();
        return;
      }
      finish();
    };
    const onError = () => {
      if (token !== playTokenRef.current) return;
      speakText();
    };

    try {
      audio.pause();
      audio.currentTime = 0;
      audio.src = src;
      audio.addEventListener("loadedmetadata", onMeta, { once: true });
      audio.addEventListener("ended", onEnded, { once: true });
      audio.addEventListener("error", onError, { once: true });
      await audio.play();
    } catch {
      speakText();
    }
  };

  const goNextAfterAnswer = useCallback(() => {
    clearFeedbackTimer();
    setFeedback(null);
    setAnswersLocked(false);

    if (!task || questionIndex >= task.questions.length - 1) {
      setReadyToProceed(true);
      return;
    }

    setQuestionIndex((i) => i + 1);
  }, [task, questionIndex, clearFeedbackTimer]);

  const handleAnswer = (answer: string) => {
    if (!task || !question || !hasHeard || isPlaying || answersLocked || readyToProceed) return;

    const ok = isCorrectAnswer(question, answer);
    setAnswersLocked(true);
    setFeedback({ answer, kind: ok ? "correct" : "incorrect" });
    if (ok) setCorrectCount((c) => c + 1);
    else setIncorrectCount((c) => c + 1);

    clearFeedbackTimer();
    feedbackTimerRef.current = window.setTimeout(() => {
      goNextAfterAnswer();
    }, FEEDBACK_MS);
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

  const listenDisabled = readyToProceed || isPlaying;
  const answersDisabled = !hasHeard || isPlaying || answersLocked || readyToProceed || !question;
  const showQuestions = hasHeard && !isPlaying && question && !readyToProceed;

  const getAnswerStyle = (option: string) => {
    if (feedback?.answer === option && feedback.kind === "correct") {
      return { border: "3px solid #10b981", background: "#BDFBDE" };
    }
    if (feedback?.answer === option && feedback.kind === "incorrect") {
      return { border: "3px solid #ef4444", background: "#FFD6D6" };
    }
    return { border: "2px solid #D1D5DB", background: "#F8F9FA" };
  };

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <audio ref={audioRef} />
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
        <style>{`
          @keyframes listenGlow {
            0% { background-color: #22c55e; box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); transform: scale(1); }
            50% { background-color: #15803d; box-shadow: 0 0 0 14px rgba(34, 197, 94, 0.35); transform: scale(1.04); }
            100% { background-color: #22c55e; box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); transform: scale(1); }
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
            <button
              type="button"
              onClick={handleListen}
              disabled={listenDisabled}
              className={[
                "mb-4 inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-white sm:mb-6 sm:px-8 sm:py-3 sm:text-lg",
                listenDisabled ? "cursor-not-allowed bg-green-400 opacity-70" : "bg-green-500 hover:bg-green-600",
              ].join(" ")}
              style={
                listenGlowActive
                  ? {
                      animation: "listenGlow 1.2s ease-in-out infinite",
                      willChange: "transform, box-shadow, background-color",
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

            {showQuestions ? (
              <div className="flex w-full max-w-3xl min-h-0 flex-1 flex-col">
                <div className="mb-3 text-center text-[clamp(1rem,2.6vw,1.4rem)] font-semibold leading-snug text-slate-900 sm:mb-5">
                  {question.question}
                </div>
                <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
                  {question.answers.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleAnswer(option)}
                      disabled={answersDisabled}
                      style={{
                        ...getAnswerStyle(option),
                        borderRadius: 16,
                        minHeight: "clamp(64px, 12vh, 96px)",
                        padding: "12px 14px",
                        fontWeight: 700,
                        fontSize: "clamp(0.95rem, 2.4vw, 1.25rem)",
                        cursor: answersDisabled ? "not-allowed" : "pointer",
                        color: "#0f172a",
                        transition: "all 0.15s ease",
                        boxSizing: "border-box",
                        width: "100%",
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center text-sm font-medium text-slate-500 sm:text-base">
                {readyToProceed
                  ? "Все вопросы отвечены"
                  : isPlaying
                    ? "Слушайте текст…"
                    : "Сначала послушайте текст"}
              </div>
            )}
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
