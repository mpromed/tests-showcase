"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { INSTRUCTION, tasks, type Phrase } from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test85Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [currentPhrase, setCurrentPhrase] = useState("");
  const [currentAudioFile, setCurrentAudioFile] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [showResult, setShowResult] = useState<"correct" | "incorrect" | "">("");
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [incorrectSlot, setIncorrectSlot] = useState<number | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayedSound, setHasPlayedSound] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const task = tasks[taskIndex];
  const choices: Phrase[] = task ? [...task.phrases] : [];
  const isLastTask = taskIndex >= tasks.length - 1;

  const resetRound = useCallback(() => {
    if (!task) return;
    const randomIndex = Math.floor(Math.random() * 2);
    const chosen = task.phrases[randomIndex];
    setCorrectAnswer(randomIndex);
    setCurrentPhrase(chosen?.phrase ?? "");
    setCurrentAudioFile(chosen?.audio ?? "");
    setShowResult("");
    setSelectedImage(null);
    setIncorrectSlot(null);
    setHasPlayedSound(false);
    setReadyToProceed(false);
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
    if (isPlaying) return;
    setHasPlayedSound(true);
    const audio = audioRef.current;
    const src = `/tests/${config.id}/media/audio/${currentAudioFile || "placeholder.mp3"}`;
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
    const u = new SpeechSynthesisUtterance(currentPhrase);
    u.lang = "ru-RU";
    u.rate = 0.8;
    u.onend = () => setIsPlaying(false);
    u.onerror = () => setIsPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  const handleImageClick = (imageIndex: number) => {
    setSelectedImage(imageIndex);
    if (imageIndex === correctAnswer) {
      setCorrectCount((c) => c + 1);
      setShowResult("correct");
      window.setTimeout(() => {
        setShowResult("");
        setReadyToProceed(true);
      }, 900);
    } else {
      setIncorrectCount((c) => c + 1);
      setIncorrectSlot(imageIndex);
      setShowResult("incorrect");
      window.setTimeout(() => {
        setShowResult("");
        setSelectedImage(null);
        setIncorrectSlot(null);
      }, 1000);
    }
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

  if (!task) return null;

  const choicesDisabled = selectedImage !== null || isPlaying || !hasPlayedSound;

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

        <div className="mb-2 flex shrink-0 justify-center sm:mb-3">
          <button
            type="button"
            onClick={speak}
            className={[
              "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-white transition-colors sm:gap-3 sm:px-8 sm:py-3 sm:text-lg",
              "bg-green-500",
              isPlaying ? "" : "hover:bg-green-600",
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              isPlaying
                ? {
                    animation: "listenGlow 1.2s ease-in-out infinite",
                    willChange: "transform, filter, box-shadow, background-color",
                  }
                : undefined
            }
            aria-label="Послушайте"
          >
            <span>Послушайте</span>
            <span aria-hidden className="text-xl sm:text-2xl">
              🔊
            </span>
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-4">
          {choices.map((p, idx) => {
            const isCorrectChoice = selectedImage === idx && idx === correctAnswer;
            const isIncorrectChoice = incorrectSlot === idx;
            return (
              <div key={`card-${idx}`} className="flex min-h-0 min-w-0 flex-col items-center gap-1 sm:gap-2">
                <div
                  className={[
                    "flex min-h-0 w-full flex-1 flex-col rounded-2xl transition",
                    isCorrectChoice ? "border-2 border-green-500 bg-green-50" : "",
                    isIncorrectChoice ? "border-2 border-red-500" : "",
                    !isCorrectChoice && !isIncorrectChoice && selectedImage === null
                      ? "border-2 border-gray-200 hover:border-indigo-300"
                      : "",
                    !isCorrectChoice && !isIncorrectChoice && selectedImage !== null
                      ? "border-2 border-gray-200 opacity-80"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <button
                    type="button"
                    onClick={() => handleImageClick(idx)}
                    disabled={choicesDisabled}
                    className="flex min-h-0 w-full flex-1 overflow-hidden rounded-2xl bg-white text-left shadow-sm transition disabled:cursor-not-allowed"
                  >
                    <div className="flex aspect-square max-h-full w-full items-center justify-center bg-white">
                      <img
                        src={`/tests/${config.id}/media/images/${p.image || "placeholder.png"}`}
                        alt={p.phrase}
                        className="max-h-full max-w-full object-contain"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = "1";
                            img.src = "/placeholder.svg";
                          }
                        }}
                      />
                    </div>
                  </button>
                </div>

                {isCorrectChoice ? (
                  <div className="w-full shrink-0 rounded-lg border-2 border-green-500 bg-[#ecfdf5] px-2 py-1.5 text-center text-sm font-medium text-slate-900 sm:px-4 sm:py-2 sm:text-base">
                    {p.phrase}
                  </div>
                ) : null}
              </div>
            );
          })}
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

      {showResult === "correct" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      ) : null}

      {showResult === "incorrect" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-red-500 p-8 text-6xl text-white">✗</div>
        </div>
      ) : null}
    </div>
  );
}
