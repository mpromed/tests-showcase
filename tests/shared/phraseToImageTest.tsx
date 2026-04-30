"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { TestComponentProps } from "./TestInterface";
import { useTestDebugShortcuts } from "./useTestDebugShortcuts";
import { useTestAutoRun } from "./useTestAutoRun";

export type PhraseToImageItem = {
  id: number;
  phrase: string;
  mediaPath: string;
};

type PhraseToImageTestOptions = {
  playButtonVariant?: "default" | "test-15-main";
  requireListenBeforeChoose?: boolean;
  fitToViewportNoScroll?: boolean;
};

export function createPhraseToImageTestComponent(
  items: PhraseToImageItem[],
  opts?: PhraseToImageTestOptions,
) {
  return function PhraseToImageTest({ config, onComplete }: TestComponentProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [correctCount, setCorrectCount] = useState(0);
    const [incorrectCount, setIncorrectCount] = useState(0);
    const [elapsedMs, setElapsedMs] = useState(0);
    const [showFeedback, setShowFeedback] = useState<"correct" | "incorrect" | null>(null);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasPlayedSound, setHasPlayedSound] = useState(false);
    const [readyToProceed, setReadyToProceed] = useState(false);
    const startedAtIsoRef = useRef<string>("");
    const elapsedMsRef = useRef<number>(0);
    const completedRef = useRef(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const clickLockedRef = useRef(false);

    const currentItem = items[currentIndex];

    const handleTaskSelect = useCallback(
      (idx: number) => {
        const next = Number(idx);
        if (Number.isNaN(next) || !Number.isFinite(next)) return;
        const clamped = Math.max(0, Math.min(items.length - 1, Math.trunc(next)));
        setCurrentIndex(clamped);
        setShowFeedback(null);
        setSelectedImage(null);
        setHasPlayedSound(false);
        setReadyToProceed(false);
        clickLockedRef.current = false;
      },
      [items.length],
    );

    useEffect(() => {
      setHasPlayedSound(false);
      setReadyToProceed(false);
      clickLockedRef.current = false;
    }, [currentIndex]);

    const options = useMemo(() => {
      if (!currentItem) return [];
      const currentPath = currentItem.mediaPath;
      const uniqueWrong = Array.from(
        new Set(items.filter((i) => i.id !== currentItem.id).map((i) => i.mediaPath)),
      ).filter((p) => p !== currentPath);

      // Pick up to 3 unique wrong options.
      const wrongPicked: string[] = [];
      const pool = [...uniqueWrong];
      while (wrongPicked.length < 3 && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        const [p] = pool.splice(idx, 1);
        if (p) wrongPicked.push(p);
      }

      // Ensure final options are unique (including the correct one).
      const merged = Array.from(new Set([...wrongPicked, currentPath]));
      return merged.sort(() => Math.random() - 0.5);
    }, [currentIndex, currentItem, items]);

    useEffect(() => {
      startedAtIsoRef.current = new Date().toISOString();
      elapsedMsRef.current = 0;
      const t = window.setInterval(() => {
        elapsedMsRef.current += 100;
        setElapsedMs(elapsedMsRef.current);
      }, 100);
      return () => window.clearInterval(t);
    }, []);

    const handleImageClickRef = useRef<(path: string) => void>(() => {});
    const handleImageClick = useCallback(
      (path: string) => {
        // Prevent double clicks before state updates land.
        if (clickLockedRef.current) return;
        if (showFeedback !== null) return;
        if (readyToProceed) return;
        clickLockedRef.current = true;
        setSelectedImage(path);
        const isCorrect = path === currentItem.mediaPath;
        if (isCorrect) setCorrectCount((c) => c + 1);
        else setIncorrectCount((c) => c + 1);
        setShowFeedback(isCorrect ? "correct" : "incorrect");

        setTimeout(() => {
          setShowFeedback(null);
          setSelectedImage(null);
          setReadyToProceed(true);
          clickLockedRef.current = false;
        }, 1200);
      },
      [showFeedback, currentItem, currentIndex, correctCount, incorrectCount, items.length, onComplete, config],
    );
    handleImageClickRef.current = handleImageClick;

    const fillCorrect = useCallback(() => {
      if (showFeedback !== null || !currentItem) return;
      handleImageClickRef.current(currentItem.mediaPath);
    }, [showFeedback, currentItem]);
    const fillRandom = useCallback(() => {
      if (showFeedback !== null || options.length === 0) return;
      const path = options[Math.floor(Math.random() * options.length)];
      handleImageClickRef.current(path);
    }, [showFeedback, options]);
    const submitCurrent = useCallback(() => {}, []);

    useTestDebugShortcuts({
      disabled: showFeedback !== null,
      onFillCorrect: fillCorrect,
      onFillRandom: fillRandom,
    });
    useTestAutoRun({
      totalSteps: items.length,
      fillCorrect,
      fillRandom,
      submitCurrent,
      disabled: showFeedback !== null,
    });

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

    if (!currentItem) return null;

    const formatTime = (s: number) => {
      const m = Math.floor(s / 60);
      const sec = s % 60;
      return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    };

    const playButtonVariant = opts?.playButtonVariant ?? "default";
    const requireListenBeforeChoose = opts?.requireListenBeforeChoose ?? false;
    const fitToViewportNoScroll = opts?.fitToViewportNoScroll ?? false;
    const choicesDisabled =
      showFeedback !== null ||
      readyToProceed ||
      isPlaying ||
      (requireListenBeforeChoose && !hasPlayedSound);

    const isLastTask = currentIndex >= items.length - 1;

    const handleNextTask = () => {
      if (isLastTask) return;
      setCurrentIndex((i) => Math.min(items.length - 1, i + 1));
      setShowFeedback(null);
      setSelectedImage(null);
      setHasPlayedSound(false);
      setReadyToProceed(false);
      clickLockedRef.current = false;
    };

    return (
      <div
        className="bg-gradient-to-br from-amber-50 to-orange-50"
        style={
          fitToViewportNoScroll
            ? { height: "100dvh", overflow: "hidden", boxSizing: "border-box" }
            : { minHeight: "100dvh" }
        }
      >
        <div
          style={{
            padding: fitToViewportNoScroll ? 12 : 24,
            maxWidth: 1100,
            margin: "0 auto",
            height: fitToViewportNoScroll ? "100%" : undefined,
            boxSizing: "border-box",
          }}
        >
          <audio ref={audioRef} />
          <div
            className="mx-auto flex max-w-4xl flex-col min-h-0"
            style={fitToViewportNoScroll ? { height: "100%" } : undefined}
          >
            {playButtonVariant === "test-15-main" ? (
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
            ) : null}

            <div
              className={`${
                fitToViewportNoScroll ? "mb-3" : "mb-6"
              } flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow`}
            >
              <div className="w-full text-xl font-bold text-slate-900">
                {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
                {config.name}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={currentIndex}
                  onChange={(e) => handleTaskSelect(Number(e.target.value))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                  aria-label="Выбор задания"
                  disabled={showFeedback !== null || readyToProceed || isPlaying}
                >
                  {items.map((it, idx) => (
                    <option key={it.id} value={idx}>
                      Задание {it.id}
                    </option>
                  ))}
                </select>
                <div className="text-lg font-semibold">
                  Задание {currentIndex + 1} из {items.length}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <span className="font-semibold text-green-600">✓ {correctCount}</span>
                <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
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

            <div style={{ textAlign: "center", marginBottom: fitToViewportNoScroll ? 10 : 18 }}>
              <div
                style={{
                  fontSize: fitToViewportNoScroll ? "clamp(18px, 3.2vh, 28px)" : 28,
                  fontWeight: 500,
                  color: "#0f172a",
                  lineHeight: 1.1,
                }}
              >
                Прослушайте фразу
              </div>
              <div
                style={{
                  marginTop: fitToViewportNoScroll ? 4 : 6,
                  fontSize: fitToViewportNoScroll ? "clamp(12px, 2.2vh, 16px)" : 16,
                  fontWeight: 600,
                  color: "#334155",
                }}
              >
                и выберите подходящую картинку
              </div>
            </div>

            <div
              className={`${
                fitToViewportNoScroll ? "mb-3 gap-2 p-3" : "mb-8 gap-4 p-6"
              } flex flex-col items-center rounded-xl bg-white shadow`}
            >
              <p
                className={
                  fitToViewportNoScroll
                    ? "text-base font-semibold text-gray-800"
                    : "text-2xl font-semibold text-gray-800"
                }
                style={
                  fitToViewportNoScroll
                    ? {
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        textAlign: "center",
                        lineHeight: 1.15,
                      }
                    : undefined
                }
              >
                {currentItem.phrase}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isPlaying) return;
                  if (readyToProceed) return;
                  setHasPlayedSound(true);
                  const audio = audioRef.current;
                  const src = `/tests/${config.id}/media/audio/${currentItem.id}.mp3`;
                  if (audio) {
                    try {
                      setIsPlaying(true);
                      audio.pause();
                      audio.currentTime = 0;
                      audio.src = src;
                      const clear = () => setIsPlaying(false);
                      audio.addEventListener("ended", clear, { once: true });
                      audio.addEventListener("error", clear, { once: true });
                      // eslint-disable-next-line @typescript-eslint/no-floating-promises
                      audio.play().catch(() => {
                        setIsPlaying(false);
                        if (typeof window !== "undefined" && window.speechSynthesis) {
                          setIsPlaying(true);
                          window.speechSynthesis.cancel();
                          const u = new SpeechSynthesisUtterance(currentItem.phrase);
                          u.lang = "ru-RU";
                          u.onend = () => setIsPlaying(false);
                          u.onerror = () => setIsPlaying(false);
                          window.speechSynthesis.speak(u);
                        }
                      });
                      return;
                    } catch {
                      setIsPlaying(false);
                    }
                  }
                  if (typeof window !== "undefined" && window.speechSynthesis) {
                    setIsPlaying(true);
                    window.speechSynthesis.cancel();
                    const u = new SpeechSynthesisUtterance(currentItem.phrase);
                    u.lang = "ru-RU";
                    u.onend = () => setIsPlaying(false);
                    u.onerror = () => setIsPlaying(false);
                    window.speechSynthesis.speak(u);
                  }
                }}
                className={
                  playButtonVariant === "test-15-main"
                    ? [
                        "inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-xl font-semibold text-white transition-colors",
                        "bg-green-500",
                        isPlaying ? "" : "hover:bg-green-600",
                      ]
                        .filter(Boolean)
                        .join(" ")
                    : "flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-white hover:bg-green-600"
                }
                style={
                  playButtonVariant === "test-15-main" && isPlaying
                    ? {
                        animation: "listenGlow 1.2s ease-in-out infinite",
                        willChange: "transform, filter, box-shadow, background-color",
                      }
                    : undefined
                }
                aria-label="Произнести фразу"
              >
                {playButtonVariant === "test-15-main" ? (
                  <>
                    <span>Послушайте</span>
                    <span aria-hidden className="text-2xl">
                      🔊
                    </span>
                  </>
                ) : (
                  <span className="text-2xl">🔊</span>
                )}
              </button>
            </div>

            <div
              className={
                fitToViewportNoScroll
                  ? "grid flex-1 min-h-0 grid-cols-2 grid-rows-2 gap-3 overflow-hidden"
                  : "grid grid-cols-2 gap-3 sm:gap-4"
              }
              style={fitToViewportNoScroll ? { alignContent: "stretch" } : undefined}
            >
              {options.map((path) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => handleImageClick(path)}
                  disabled={choicesDisabled}
                  className={
                    fitToViewportNoScroll
                      ? [
                          "relative h-full min-h-0 min-w-0 overflow-hidden rounded-xl border-2",
                          selectedImage === path && showFeedback === "correct"
                            ? "border-green-500 bg-green-50"
                            : selectedImage === path && showFeedback === "incorrect"
                              ? "border-red-500 bg-red-50"
                              : choicesDisabled
                                ? "border-gray-200 opacity-60"
                                : "border-gray-200 hover:border-indigo-300",
                        ].join(" ")
                      : `relative h-[min(22vh,220px)] min-h-0 min-w-0 overflow-hidden rounded-xl border-2 transition sm:h-auto sm:aspect-square ${
                          selectedImage === path && showFeedback === "correct"
                            ? "border-green-500 bg-green-50"
                            : selectedImage === path && showFeedback === "incorrect"
                              ? "border-red-500 bg-red-50"
                              : choicesDisabled
                                ? "border-gray-200 opacity-60"
                                : "border-gray-200 hover:border-indigo-300"
                        }`
                  }
                >
                  <Image
                    src={path}
                    alt=""
                    fill
                    sizes="(max-width: 768px) 50vw, 300px"
                    className={fitToViewportNoScroll ? "object-contain bg-white" : "object-cover"}
                  />
                </button>
              ))}
            </div>

            {readyToProceed && !isLastTask ? (
              <div style={{ marginTop: 12, display: "flex", justifyContent: "center", flex: "0 0 auto" }}>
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
            ) : null}

            {readyToProceed && isLastTask ? (
              <div style={{ marginTop: 12, display: "flex", justifyContent: "center", flex: "0 0 auto" }}>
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
            ) : null}

            {fitToViewportNoScroll ? <div style={{ height: 24, flex: "0 0 auto" }} /> : null}

            {showFeedback && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
                <div
                  className={`flex h-32 w-32 items-center justify-center rounded-full text-6xl text-white ${
                    showFeedback === "correct" ? "bg-green-500" : "bg-red-500"
                  }`}
                >
                  {showFeedback === "correct" ? "✓" : "✗"}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };
}
