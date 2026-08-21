"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TestComponentProps } from "../shared/TestInterface";
import { getAudioSrc, normalizeAnswer, shuffle, tasks, type Task } from "./tasks-data";

type Level = 1 | 2;
type AnswerFeedback = "ok" | "bad";

const INSTRUCTION = "Послушайте и выберите правильный ответ";
const MAX_WRONG = 2;
const FEEDBACK_MS = 700;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function stopPlayback(ref: { current: HTMLAudioElement | null }) {
  window.speechSynthesis?.cancel();
  ref.current?.pause();
  ref.current = null;
}

function speechDurationMs(text: string) {
  return Math.min(120000, 900 + text.length * 75);
}

function speakRu(text: string, onDone?: () => void) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) {
      window.setTimeout(() => onDone?.(), speechDurationMs(text));
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ru-RU";
    utterance.rate = 0.85;
    if (onDone) {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        onDone();
      };
      utterance.onend = finish;
      window.setTimeout(finish, speechDurationMs(text) + 300);
    }
    synth.speak(utterance);
  } catch {
    window.setTimeout(() => onDone?.(), speechDurationMs(text));
  }
}

function AnswerChoice({
  label,
  feedback,
  inactive,
  onClick,
}: {
  label: string;
  feedback?: AnswerFeedback | null;
  inactive?: boolean;
  onClick?: () => void;
}) {
  const stateClass =
    feedback === "ok"
      ? "border-green-500 bg-green-50"
      : feedback === "bad"
        ? "border-red-500 bg-red-50"
        : "border-gray-400 bg-white";

  const className = [
    "box-border w-full rounded-xl border-2 border-solid px-4 py-3 text-left text-[clamp(0.85rem,2.2vw,1.05rem)] font-semibold leading-snug text-slate-800 shadow-sm sm:px-5 sm:py-3.5",
    stateClass,
    inactive ? "cursor-default" : "cursor-pointer hover:border-indigo-400",
  ].join(" ");

  return (
    <button
      type="button"
      onClick={inactive ? undefined : onClick}
      className={[className, "appearance-none outline-none"].join(" ")}
      aria-disabled={inactive}
    >
      {label}
    </button>
  );
}

export default function Test80Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [level, setLevel] = useState<Level>(1);
  const [answerOrder, setAnswerOrder] = useState<string[]>([]);
  const [showAnswers, setShowAnswers] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);
  const [answerFeedback, setAnswerFeedback] = useState<Record<string, AnswerFeedback>>({});
  const [choicesLocked, setChoicesLocked] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef(0);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;

  const showQuestionText = level === 2 && wrongCount >= 1;

  const resetRound = useCallback((forTask: Task | undefined = task) => {
    if (!forTask) return;
    stopPlayback(playbackRef);
    playTokenRef.current += 1;
    setAnswerOrder(shuffle(forTask.answers));
    setShowAnswers(false);
    setIsPlaying(false);
    setWrongCount(0);
    setAnswerFeedback({});
    setChoicesLocked(false);
    setReadyToProceed(false);
  }, [task]);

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
      stopPlayback(playbackRef);
    },
    [],
  );

  useEffect(() => {
    resetRound(task);
  }, [taskIndex, task, resetRound]);

  const playQuestion = useCallback(() => {
    if (!task || isPlaying || choicesLocked || readyToProceed) return;

    playTokenRef.current += 1;
    const token = playTokenRef.current;
    stopPlayback(playbackRef);

    flushSync(() => {
      setIsPlaying(true);
    });

    const finish = () => {
      if (playTokenRef.current !== token) return;
      playbackRef.current = null;
      setIsPlaying(false);
      setShowAnswers(true);
    };

    const url = getAudioSrc(task.audio);
    const a = new Audio(url);
    playbackRef.current = a;
    const playStartedAt = performance.now();

    a.addEventListener("ended", () => finish(), { once: true });
    a.addEventListener(
      "error",
      () => {
        if (playTokenRef.current !== token) return;
        playbackRef.current = null;
        speakRu(task.question, finish);
      },
      { once: true },
    );
    void a.play().catch(() => {
      if (playTokenRef.current !== token) return;
      playbackRef.current = null;
      if (performance.now() - playStartedAt < 200) {
        speakRu(task.question, finish);
        return;
      }
      finish();
    });
  }, [choicesLocked, isPlaying, readyToProceed, task]);

  const goToNextTask = useCallback(() => {
    if (!isLastTask) {
      setTaskIndex((i) => i + 1);
      return;
    }
    setReadyToProceed(true);
  }, [isLastTask]);

  const handleAnswerClick = (answer: string) => {
    if (!task || isPlaying || !showAnswers || choicesLocked || readyToProceed) return;

    const isCorrect = normalizeAnswer(answer) === normalizeAnswer(task.correctAnswer);
    setChoicesLocked(true);
    setAnswerFeedback({ [answer]: isCorrect ? "ok" : "bad" });

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      window.setTimeout(() => {
        goToNextTask();
      }, FEEDBACK_MS);
      return;
    }

    setIncorrectCount((c) => c + 1);
    const nextWrong = wrongCount + 1;
    setWrongCount(nextWrong);

    window.setTimeout(() => {
      setAnswerFeedback({});
      if (nextWrong >= MAX_WRONG) {
        goToNextTask();
        return;
      }
      setChoicesLocked(false);
    }, FEEDBACK_MS);
  };

  const handleLevelChange = (next: Level) => {
    stopPlayback(playbackRef);
    setLevel(next);
    setTaskIndex(0);
    const firstTask = tasks[0];
    if (firstTask) resetRound(firstTask);
  };

  const handleTaskSelect = (idx: number) => {
    stopPlayback(playbackRef);
    setTaskIndex(idx);
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    finishTest();
  };

  const finishTest = () => {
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

  const playGlowActive = isPlaying;
  const answersInactive = isPlaying || choicesLocked || readyToProceed;

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pb-2 pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <style>{`
          @keyframes playGlow {
            0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); transform: scale(1); }
            50% { box-shadow: 0 0 0 14px rgba(34, 197, 94, 0.35); transform: scale(1.04); }
            100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); transform: scale(1); }
          }
        `}</style>

        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={String(level)}
              onChange={(e) => handleLevelChange(Number(e.target.value) as Level)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор уровня"
              disabled={choicesLocked || readyToProceed}
            >
              <option value="1">Уровень 1</option>
              <option value="2">Уровень 2 (облегчённый)</option>
            </select>
            <select
              value={taskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
              disabled={choicesLocked || readyToProceed}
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
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-6 sm:py-2 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.8rem,2.2vw,1.5rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto py-2 sm:gap-4 sm:py-3">
            <button
              type="button"
              onClick={playQuestion}
              disabled={isPlaying || choicesLocked || readyToProceed}
              className={[
                "inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold text-white sm:px-8 sm:py-3.5 sm:text-lg",
                isPlaying || choicesLocked || readyToProceed
                  ? "cursor-not-allowed bg-green-400 opacity-70"
                  : "bg-green-500 hover:bg-green-600",
                playGlowActive ? "cursor-wait" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={playGlowActive ? { animation: "playGlow 1.2s ease-in-out infinite" } : undefined}
              aria-label="Послушайте"
              aria-busy={isPlaying}
            >
              <span>Послушайте</span>
              <span aria-hidden className="text-xl">
                🔊
              </span>
            </button>

            {showQuestionText && (
              <p className="w-full max-w-2xl px-2 text-center text-[clamp(0.85rem,2.2vw,1.1rem)] leading-relaxed text-slate-700 sm:px-4">
                {task.question}
              </p>
            )}

            {showAnswers ? (
              <div className="flex w-full max-w-xl flex-col gap-2 sm:gap-2.5">
                {answerOrder.map((answer) => (
                  <AnswerChoice
                    key={answer}
                    label={answer}
                    feedback={answerFeedback[answer] ?? null}
                    inactive={answersInactive}
                    onClick={() => handleAnswerClick(answer)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-center text-sm text-slate-500 sm:text-base">
                {isPlaying ? "Слушайте задачу…" : "Нажмите «Послушайте», чтобы начать"}
              </p>
            )}
          </div>

          {readyToProceed && (
            <div className="flex shrink-0 justify-center py-3 sm:py-4">
              <button
                type="button"
                onClick={handleNextTask}
                className="rounded-full border-0 bg-emerald-500 px-8 py-2.5 text-lg font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
              >
                Завершить
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
