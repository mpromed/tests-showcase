"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { STIMULI, distractorForLevel, type StimulusRow } from "./tasks-data";

const MEDIA_BASE = "/tests/test-26-main/media";

type Difficulty = 1 | 2 | 3;

type Side = "left" | "right";

type CardModel = { side: Side; text: string; imageUrl: string | null };

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function speakPhrase(text: string, onDone?: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ru-RU";
  u.rate = 0.92;
  if (onDone) {
    u.onend = onDone;
    u.onerror = onDone;
  }
  window.speechSynthesis.speak(u);
}

function MicIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="36"
      height="36"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function buildPair(row: StimulusRow, level: Difficulty): { left: CardModel; right: CardModel } {
  const target = row.phrase;
  const distractor = distractorForLevel(row, level);
  const targetImg = `${MEDIA_BASE}/images/${row.image}`;
  const distractorImg =
    level === 1
      ? `${MEDIA_BASE}/images/${row.col2Image}`
      : level === 2
        ? `${MEDIA_BASE}/images/${row.col3Image}`
        : `${MEDIA_BASE}/images/${row.col4Image}`;
  const targetFirst = Math.random() < 0.5;
  if (targetFirst) {
    return {
      left: { side: "left", text: target, imageUrl: targetImg },
      right: { side: "right", text: distractor, imageUrl: distractorImg },
    };
  }
  return {
    left: { side: "left", text: distractor, imageUrl: distractorImg },
    right: { side: "right", text: target, imageUrl: targetImg },
  };
}

function pickRandomPhrase(leftText: string, rightText: string): string {
  return Math.random() < 0.5 ? leftText : rightText;
}

export default function Test26Main({ config, onComplete }: TestComponentProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [order, setOrder] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [pair, setPair] = useState<{ left: CardModel; right: CardModel } | null>(null);

  /** Фраза, озвученная при нажатии микрофона (случайная из двух при первом нажатии). */
  const [activePhrase, setActivePhrase] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ side: Side; ok: boolean } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);

  const total = STIMULI.length;
  const done = index >= total;

  function handleTaskSelect(next: number) {
    const clamped = Math.max(0, Math.min(total - 1, Math.trunc(next)));
    setIndex(clamped);
    setActivePhrase(null);
    setFeedback(null);
    setReadyToProceed(false);
  }

  const currentRow = useMemo(() => {
    if (index >= order.length) return null;
    const id = order[index];
    return STIMULI.find((r) => r.id === id) ?? null;
  }, [index, order]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const rebuildPair = useCallback(
    (row: StimulusRow, lev: Difficulty) => {
      setPair(buildPair(row, lev));
      setActivePhrase(null);
      setFeedback(null);
    },
    [],
  );

  useEffect(() => {
    if (!currentRow) {
      setPair(null);
      return;
    }
    rebuildPair(currentRow, difficulty);
  }, [currentRow, difficulty, rebuildPair]);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      audioRef.current?.pause();
      if (advanceTimerRef.current != null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const finishTest = useCallback(() => {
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
  }, [config.id, correctCount, incorrectCount, onComplete]);

  useEffect(() => {
    // no auto-finish; finish via button
  }, [done, finishTest]);

  function playAudioFile(url: string, phrase: string) {
    const el = audioRef.current;
    if (!el) {
      setIsPlaying(true);
      speakPhrase(phrase, () => setIsPlaying(false));
      return;
    }
    el.pause();
    el.currentTime = 0;
    el.src = url;

    const fallbackTts = () => {
      el.removeEventListener("error", onAudioError);
      setIsPlaying(true);
      speakPhrase(phrase, () => setIsPlaying(false));
    };
    const onAudioError = () => {
      fallbackTts();
    };

    el.addEventListener("error", onAudioError, { once: true });
    setIsPlaying(true);
    const clear = () => setIsPlaying(false);
    el.addEventListener("ended", clear, { once: true });
    el.addEventListener("error", clear, { once: true });

    void el.play().catch(() => {
      el.removeEventListener("error", onAudioError);
      setIsPlaying(false);
      fallbackTts();
    });
  }

  function playUtterance(phrase: string, row: StimulusRow, level: Difficulty) {
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();

    if (phrase === row.phrase) {
      playAudioFile(`${MEDIA_BASE}/audio/${row.audio}`, phrase);
      return;
    }

    if (level === 1 && phrase === row.distractor1) {
      playAudioFile(`${MEDIA_BASE}/audio/${row.col2Audio}`, phrase);
      return;
    }

    if (level === 2 && phrase === row.distractor2) {
      playAudioFile(`${MEDIA_BASE}/audio/${row.col3Audio}`, phrase);
      return;
    }

    if (level === 3 && phrase === row.distractor3) {
      playAudioFile(`${MEDIA_BASE}/audio/${row.col4Audio}`, phrase);
      return;
    }

    speakPhrase(phrase);
  }

  function startLevel(lev: Difficulty) {
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    completedRef.current = false;
    setDifficulty(lev);
    setOrder(shuffle(STIMULI.map((r) => r.id)));
    setIndex(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setActivePhrase(null);
    setFeedback(null);
    setReadyToProceed(false);
  }

  useEffect(() => {
    // открываем сразу задание (уровень 1)
    startLevel(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleMic() {
    if (!pair || feedback || !currentRow || readyToProceed || isPlaying) return;
    if (activePhrase === null) {
      const phrase = pickRandomPhrase(pair.left.text, pair.right.text);
      setActivePhrase(phrase);
      playUtterance(phrase, currentRow, difficulty);
    } else {
      playUtterance(activePhrase, currentRow, difficulty);
    }
  }

  function handleCardClick(side: Side, text: string) {
    if (!pair || feedback || !activePhrase || readyToProceed) return;
    const isCorrect = text === activePhrase;
    setFeedback({ side, ok: isCorrect });
    if (isCorrect) setCorrectCount((c) => c + 1);
    else setIncorrectCount((c) => c + 1);

    if (advanceTimerRef.current != null) window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      setReadyToProceed(true);
    }, 1100);
  }

  function handleFinishClick() {
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    finishTest();
  }

  const isLastTask = index >= total - 1;

  function handleNextClick() {
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    setReadyToProceed(false);
    setActivePhrase(null);
    setFeedback(null);
    setIndex((i) => i + 1);
  }

  if (done) {
    return (
      <div className="min-h-screen bg-gray-50 p-4 md:p-8">
        <div className="mx-auto max-w-2xl rounded-xl bg-white p-10 text-center shadow-lg">
          <p className="text-2xl font-bold text-gray-900">Готово</p>
          <p className="mt-4 text-xl text-gray-600">
            Верно: {correctCount} · Ошибок: {incorrectCount}
          </p>
          <p className="mt-2 font-mono text-gray-500">{formatTime(elapsedMs)}</p>
        </div>
      </div>
    );
  }

  if (!pair || !currentRow) {
    return (
      <div className="min-h-screen bg-gray-50 p-8 text-center text-gray-600">
        Загрузка…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-3 sm:p-4 md:p-8 landscape:p-4">
      <audio ref={audioRef} preload="metadata" className="hidden" />
      <div className="mx-auto max-w-5xl">
        {/* Header (взят по структуре из test-13-main) */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={difficulty}
              onChange={(e) => startLevel(Number(e.target.value) as Difficulty)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор уровня"
            >
              <option value={1}>Уровень 1</option>
              <option value={2}>Уровень 2</option>
              <option value={3}>Уровень 3</option>
            </select>
            <select
              value={index}
              onChange={(e) => handleTaskSelect(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
            >
              {order.map((id, idx) => (
                <option key={id} value={idx}>
                  Задание {idx + 1}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Пара {Math.min(index + 1, total)} из {total}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={handleFinishClick}
              className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div
            style={{
              fontSize: 28,
              fontWeight: 500,
              color: "#0f172a",
              lineHeight: 1.1,
            }}
          >
            ПОКАЖИТЕ…
          </div>
        </div>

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

        <div className="rounded-2xl bg-white p-4 shadow-lg sm:p-6 md:p-10">
          <div className="mb-8 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleMic}
              disabled={Boolean(feedback || isPlaying)}
              className={[
                "inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-xl font-semibold text-white transition-colors",
                "bg-green-500",
                feedback || isPlaying ? "cursor-not-allowed opacity-80" : "hover:bg-green-600",
              ].join(" ")}
              style={
                isPlaying
                  ? {
                      animation: "listenGlow 1.2s ease-in-out infinite",
                      willChange: "transform, filter, box-shadow, background-color",
                    }
                  : undefined
              }
              aria-label="Прослушать фразу"
            >
              <span>Послушайте</span>
              <span aria-hidden className="text-2xl">
                🔊
              </span>
            </button>
            {!activePhrase ? (
              <p className="max-w-md text-center text-base text-gray-500">
                Сначала нажмите микрофон — прозвучит одна из двух сцен
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 md:gap-8">
            {(
              [
                { card: pair.left, key: "left" },
                { card: pair.right, key: "right" },
              ] as const
            ).map(({ card, key }) => {
              const fb = feedback?.side === card.side ? feedback.ok : null;
              const ring =
                fb === true
                  ? "border-green-500 bg-green-50 ring-4 ring-green-400"
                  : fb === false
                    ? "border-red-500 bg-red-50 ring-4 ring-red-400"
                    : "border-gray-200 bg-gray-50 hover:border-indigo-300 hover:bg-indigo-50/40";
              const canClick = Boolean(activePhrase && !feedback && !readyToProceed);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!canClick}
                  onClick={() => handleCardClick(card.side, card.text)}
                  className={[
                    "relative flex min-h-[140px] flex-col items-center justify-center gap-4 rounded-2xl border-4 p-5 text-left shadow-md transition-all sm:min-h-[180px] md:min-h-[220px] md:p-8",
                    ring,
                    canClick ? "cursor-pointer" : "cursor-default opacity-80",
                  ].join(" ")}
                >
                  {card.imageUrl ? (
                    <div className="relative w-full flex-1 overflow-hidden rounded-xl bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={card.imageUrl}
                        alt=""
                        className="mx-auto max-h-[min(52vw,280px)] w-full object-contain sm:max-h-[min(40vw,320px)] md:max-h-[360px]"
                        draggable={false}
                      />
                    </div>
                  ) : (
                    <span className="text-4xl sm:text-5xl" aria-hidden>
                      🖼️
                    </span>
                  )}
                  <span className="text-center text-xl font-semibold leading-snug text-gray-900 sm:text-2xl md:text-3xl">
                    {card.text}
                  </span>
                  {fb === true ? (
                    <span
                      className="absolute right-4 top-4 text-4xl text-green-600 md:text-5xl"
                      aria-hidden
                    >
                      ✅
                    </span>
                  ) : null}
                  {fb === false ? (
                    <span
                      className="absolute right-4 top-4 text-4xl text-red-600 md:text-5xl"
                      aria-hidden
                    >
                      ❌
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {readyToProceed && (
          <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
            <button
              type="button"
              onClick={isLastTask ? handleFinishClick : handleNextClick}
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
        )}
      </div>
    </div>
  );
}
