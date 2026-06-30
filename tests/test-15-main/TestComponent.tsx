"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { TASKS } from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}


export default function Test15Main({ config, onComplete }: TestComponentProps) {
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [currentPhrase, setCurrentPhrase] = useState("");
  const [currentAudioFile, setCurrentAudioFile] = useState<string>("");
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [showResult, setShowResult] = useState<"correct" | "incorrect" | "">("");
  const [selectedImage, setSelectedImage] = useState<number | null>(null);
  const [incorrectSlot, setIncorrectSlot] = useState<number | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayedSound, setHasPlayedSound] = useState(false);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const levelSecondPhraseIndex = level === 1 ? 1 : level === 2 ? 2 : 3; // 0-based: 2nd/3rd/4th phrase
  const tasks = TASKS;
  const currentTask = tasks[currentTaskIndex];
  const levelChoices = useMemo(() => {
    if (!currentTask) return [];
    return [
      currentTask.phrases[0], // phrase 1
      currentTask.phrases[levelSecondPhraseIndex],
    ];
  }, [currentTask, levelSecondPhraseIndex]);

  const handleTaskSelect = (idx: number) => {
    const next = Number(idx);
    if (Number.isNaN(next) || !Number.isFinite(next)) return;
    const clamped = Math.max(0, Math.min(tasks.length - 1, Math.trunc(next)));
    setCurrentTaskIndex(clamped);
    setReadyToProceed(false);
  };

  // Correct phrase is selected randomly ONCE when a task starts.
  useEffect(() => {
    if (!currentTask) return;
    const randomIndex = Math.floor(Math.random() * 2);
    const chosen = levelChoices[randomIndex];
    if (!chosen) return;
    setCorrectAnswer(randomIndex);
    setCurrentPhrase(chosen.phrase ?? "");
    setCurrentAudioFile(chosen.audio ?? "");
    setShowResult("");
    setSelectedImage(null);
    setIncorrectSlot(null);
    setHasPlayedSound(false);
    setReadyToProceed(false);
  }, [currentTaskIndex, level, currentTask, levelChoices]);

  useEffect(() => {
    // reset when level changes
    setCurrentTaskIndex(0);
    setShowResult("");
    setSelectedImage(null);
    setIncorrectSlot(null);
    setHasPlayedSound(false);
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
        // fallback ниже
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
      setTimeout(() => {
        setShowResult("");
        setSelectedImage(null);
        setIncorrectSlot(null);
      }, 1000);
    }
  };

  const handleNextTask = () => {
    if (currentTaskIndex >= tasks.length - 1) return;
    setCurrentTaskIndex((i) => i + 1);
    setReadyToProceed(false);
  };

  const isLastTask = currentTaskIndex === tasks.length - 1;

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

  if (!currentTask) return null;

  const choicesDisabled = selectedImage !== null || isPlaying || !hasPlayedSound;

  const difficultyOptions = [
    { value: 1 as const, label: "Уровень 1" },
    { value: 2 as const, label: "Уровень 2" },
    { value: 3 as const, label: "Уровень 3" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <audio ref={audioRef} />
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
            {difficultyOptions.length > 1 ? (
              <select
                value={level}
                onChange={(e) => setLevel(Number(e.target.value) as 1 | 2 | 3)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                aria-label="Выбор уровня"
              >
                {difficultyOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              value={currentTaskIndex}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
            >
              {tasks.map((t, idx) => (
                <option key={idx} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {currentTask.id} из {tasks.length}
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
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Покажите, где…
          </div>
        </div>

        <div className="flex justify-center mb-8">
          <button
            type="button"
            onClick={speak}
            className={[
              "inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-xl font-semibold text-white transition-colors",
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
            <span aria-hidden className="text-2xl">🔊</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {levelChoices.map((p, idx) => {
              const isCorrectChoice = selectedImage === idx && idx === correctAnswer;
              const isIncorrectChoice = incorrectSlot === idx;
              return (
                <div key={`card-${idx}`} className="flex flex-col items-center gap-3">
                  <div
                    className={[
                      "w-full rounded-2xl transition",
                      isCorrectChoice ? "border-2 border-green-500 bg-green-50" : "",
                      isIncorrectChoice ? "border-4 border-red-500" : "",
                      !isCorrectChoice && !isIncorrectChoice && selectedImage === null
                        ? "border-2 border-gray-200 hover:border-indigo-300"
                        : "",
                      !isCorrectChoice && !isIncorrectChoice && selectedImage !== null ? "border-2 border-gray-200 opacity-80" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <button
                      type="button"
                      onClick={() => handleImageClick(idx)}
                      disabled={choicesDisabled}
                      className="w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm transition"
                    >
                      <div className="aspect-square w-full bg-white">
                        <img
                          src={`/tests/${config.id}/media/images/${p?.image || "placeholder.png"}`}
                          alt={p?.phrase ?? ""}
                          className="h-full w-full object-contain"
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
                    <div className="w-full rounded-lg border-2 border-green-500 bg-[#ecfdf5] px-4 py-3 text-center text-lg font-medium text-slate-900 sm:px-6 sm:text-xl">
                      {p?.phrase ?? ""}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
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

        {showResult === "correct" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
          </div>
        )}

        {showResult === "incorrect" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div className="rounded-full bg-red-500 p-8 text-6xl text-white">✗</div>
          </div>
        )}
      </div>
    </div>
  );
}
