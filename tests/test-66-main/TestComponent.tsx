"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TestComponentProps } from "../shared/TestInterface";
import { TASKS, type TaskWord } from "./tasks-data";

function stopPlayback(ref: { current: HTMLAudioElement | null }) {
  window.speechSynthesis?.cancel();
  ref.current?.pause();
  ref.current = null;
}

function speakRu(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ru-RU";
    u.rate = 0.85;
    synth.speak(u);
  } catch {
    // ignore
  }
}

function speechDurationMs(text: string) {
  return Math.min(5000, 700 + text.length * 100);
}

const MAX_WRONG = 2;
const FEEDBACK_MS = 700;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function wordKey(taskId: number, wordId: number) {
  return `${taskId}-${wordId}`;
}

export default function Test66Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [wordIndex, setWordIndex] = useState(0);
  const [gridOrder, setGridOrder] = useState<TaskWord[]>([]);
  const [wrongCount, setWrongCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [buttonFeedback, setButtonFeedback] = useState<{ key: string; kind: "ok" | "bad" } | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasHeardCurrent, setHasHeardCurrent] = useState(false);
  const [choicesLocked, setChoicesLocked] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef(0);

  const task = TASKS[taskIndex];
  const words = task?.words ?? [];
  const targetWord = words[wordIndex] ?? null;
  const isLastTask = taskIndex >= TASKS.length - 1;

  const gridClass = useMemo(() => {
    const n = gridOrder.length;
    if (n <= 3) return "grid grid-cols-1 gap-4 sm:grid-cols-3";
    if (n === 4) return "grid grid-cols-2 gap-4";
    if (n <= 6) return "grid grid-cols-2 gap-4 sm:grid-cols-3";
    return "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";
  }, [gridOrder.length]);

  const resetRound = useCallback(() => {
    if (!task) return;
    setWordIndex(0);
    setWrongCount(0);
    setGridOrder(shuffle(task.words));
    setButtonFeedback(null);
    setReadyToProceed(false);
    setChoicesLocked(false);
    setHasHeardCurrent(false);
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

  useEffect(() => () => stopPlayback(playbackRef), []);

  const playWord = useCallback(
    (w: TaskWord) => {
      if (!w) return;
      const token = ++playTokenRef.current;

      const finish = () => {
        if (playTokenRef.current !== token) return;
        setIsPlaying(false);
        setHasHeardCurrent(true);
      };

      const playSpeech = () => {
        if (playTokenRef.current !== token) return;
        speakRu(w.word);
        window.setTimeout(finish, speechDurationMs(w.word));
      };

      stopPlayback(playbackRef);
      flushSync(() => setIsPlaying(true));

      const url = `/tests/${config.id}/media/audio/${w.audio}`;
      const a = new Audio(url);
      playbackRef.current = a;
      const playStartedAt = performance.now();

      a.addEventListener(
        "ended",
        () => {
          if (playbackRef.current !== a) return;
          playbackRef.current = null;
          if (performance.now() - playStartedAt < 200) {
            playSpeech();
            return;
          }
          finish();
        },
        { once: true },
      );
      a.addEventListener(
        "error",
        () => {
          if (playbackRef.current !== a) return;
          playbackRef.current = null;
          playSpeech();
        },
        { once: true },
      );
      void a.play().catch(() => {
        if (playbackRef.current === a) playbackRef.current = null;
        playSpeech();
      });
    },
    [config.id],
  );

  const advanceWord = useCallback(
    (opts?: { autoPlay?: boolean }) => {
      setButtonFeedback(null);
      setWrongCount(0);
      setChoicesLocked(false);

      if (wordIndex >= words.length - 1) {
        setReadyToProceed(true);
        return;
      }

      const nextIndex = wordIndex + 1;
      const nextWord = words[nextIndex];
      setHasHeardCurrent(false);
      setWordIndex(nextIndex);

      if (opts?.autoPlay && nextWord) {
        window.setTimeout(() => playWord(nextWord), 0);
      }
    },
    [wordIndex, words, playWord],
  );

  const handleListen = () => {
    if (!targetWord || isPlaying || choicesLocked || readyToProceed) return;
    void playWord(targetWord);
  };

  const handleWordClick = (clicked: TaskWord) => {
    if (!targetWord || !task || isPlaying || !hasHeardCurrent || choicesLocked) return;

    const key = wordKey(task.id, clicked.id);
    if (clicked.id === targetWord.id) {
      setCorrectCount((c) => c + 1);
      setButtonFeedback({ key, kind: "ok" });
      setChoicesLocked(true);
      window.setTimeout(() => advanceWord({ autoPlay: true }), FEEDBACK_MS);
      return;
    }

    setIncorrectCount((c) => c + 1);
    setButtonFeedback({ key, kind: "bad" });
    const nextWrong = wrongCount + 1;
    setWrongCount(nextWrong);
    setChoicesLocked(true);

    window.setTimeout(() => {
      setButtonFeedback(null);
      setChoicesLocked(false);

      if (nextWrong < MAX_WRONG) {
        void playWord(targetWord);
        return;
      }

      advanceWord({ autoPlay: true });
    }, FEEDBACK_MS);
  };

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx)));
    setTaskIndex(next);
    setReadyToProceed(false);
  };

  const handleNextTask = () => {
    if (taskIndex >= TASKS.length - 1) return;
    setTaskIndex((i) => i + 1);
    setReadyToProceed(false);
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

  const listenBlocked = choicesLocked || readyToProceed;
  const listenGlowActive = isPlaying && !listenBlocked;
  const wordsDisabled = isPlaying || !hasHeardCurrent || listenBlocked || !targetWord;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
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
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {task.id} из {TASKS.length}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-green-600 font-semibold">✓ {correctCount}</span>
            <span className="text-red-600 font-semibold">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(elapsedMs)}</span>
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
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>Выберите слово</div>
        </div>

        <div className="mb-8 flex flex-col items-center">
          <button
            type="button"
            onClick={handleListen}
            disabled={listenBlocked}
            className={[
              "inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-xl font-semibold text-white",
              listenBlocked ? "cursor-not-allowed bg-green-400 opacity-70" : "bg-green-500 hover:bg-green-600",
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
            <span aria-hidden className="text-2xl">
              🔊
            </span>
          </button>
          {!readyToProceed && targetWord ? (
            <p className="mt-3 text-base font-medium text-slate-600">
              слово {wordIndex + 1} из {words.length}
            </p>
          ) : null}
        </div>

        <div
          className={[gridClass, isPlaying ? "pointer-events-none" : ""].filter(Boolean).join(" ")}
          aria-busy={isPlaying}
        >
          {gridOrder.map((w) => {
            const key = wordKey(task.id, w.id);
            const isOk = buttonFeedback?.key === key && buttonFeedback.kind === "ok";
            const isBad = buttonFeedback?.key === key && buttonFeedback.kind === "bad";
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleWordClick(w)}
                disabled={wordsDisabled && !isOk && !isBad}
                className={[
                  "box-border min-h-[88px] rounded-2xl !border-4 !border-solid px-4 py-6 text-center text-2xl font-semibold transition-colors sm:text-3xl",
                  isOk
                    ? "!border-green-500 bg-green-50 text-green-900"
                    : isBad
                      ? "!border-red-500 bg-red-50 text-red-900"
                      : wordsDisabled
                        ? "cursor-not-allowed !border-gray-200 bg-white opacity-60"
                        : "!border-gray-200 bg-white hover:!border-indigo-400",
                ].join(" ")}
              >
                {w.word}
              </button>
            );
          })}
        </div>

        {readyToProceed && !isLastTask && (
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
        )}

        {readyToProceed && isLastTask && (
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
        )}

      </div>
    </div>
  );
}
