"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type ItemDef = { id: number; word: string; image: string };
type TaskDef = { id: number; instruction: string; audio: string; correctItemId: number };
type LevelPack = { items: ItemDef[]; tasks: TaskDef[] };

const LEVELS_RAW = tasksRaw as unknown as LevelPack[];

const LEVEL_TITLES = [
  "Уровень 1 — продукты",
  "Уровень 2 — обувь",
  "Уровень 3 — посуда",
  "Уровень 4 — мебель",
  "Уровень 5 — канцелярия",
] as const;

const TEST_ID = "test-37-main";
const ASSET_VERSION = "2026-05-12";
const MAX_WRONG = 3;

function mediaUrl(pathUnderMedia: string): string {
  const p = pathUnderMedia.replace(/^\/+/, "");
  return `/tests/${TEST_ID}/media/${p}?v=${ASSET_VERSION}`;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function stopPlayback(playbackRef: { current: HTMLAudioElement | null }) {
  window.speechSynthesis?.cancel();
  playbackRef.current?.pause();
  playbackRef.current = null;
}

function speakRu(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ru-RU";
    u.rate = 1;
    synth.cancel();
    synth.speak(u);
  } catch {
    // ignore
  }
}

function levelTitle(i: number): string {
  return LEVEL_TITLES[i] ?? `Уровень ${i + 1}`;
}

export default function Test37Main({ config, onComplete }: TestComponentProps) {
  const [levelIndex, setLevelIndex] = useState(0);

  const items = useMemo(() => LEVELS_RAW[levelIndex]?.items ?? [], [levelIndex]);
  const tasks = useMemo(() => LEVELS_RAW[levelIndex]?.tasks ?? [], [levelIndex]);

  const [taskIndex, setTaskIndex] = useState(0);
  const currentTask = tasks[taskIndex] ?? null;

  const [grid, setGrid] = useState<ItemDef[]>([]);
  const [audioLocked, setAudioLocked] = useState(false);
  const [feedback, setFeedback] = useState<{ itemId: number; kind: "ok" | "bad" } | null>(null);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [popup, setPopup] = useState<"ok" | "bad" | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [textFallbackIds, setTextFallbackIds] = useState<Set<number>>(() => new Set());

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    setGrid(shuffle(items));
    setAudioLocked(false);
    setFeedback(null);
    setReadyToProceed(false);
    setPopup(null);
    setWrongCount(0);
    setTextFallbackIds(new Set());
    stopPlayback(playbackRef);
  }, [taskIndex, levelIndex, items]);

  const isLastTask = taskIndex >= tasks.length - 1;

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
  }, [config.id, onComplete, correctCount, incorrectCount]);

  const playTaskAudio = useCallback(() => {
    if (!currentTask || audioLocked) return;
    stopPlayback(playbackRef);
    setAudioLocked(true);
    const src = mediaUrl(`audio/${currentTask.audio}`);
    const a = new Audio(src);
    playbackRef.current = a;
    const unlock = () => {
      if (playbackRef.current === a) playbackRef.current = null;
      setAudioLocked(false);
    };
    a.addEventListener("ended", unlock, { once: true });
    a.addEventListener(
      "error",
      () => {
        stopPlayback(playbackRef);
        speakRu(currentTask.instruction);
        window.setTimeout(unlock, 700);
      },
      { once: true },
    );
    void a.play().catch(() => {
      stopPlayback(playbackRef);
      speakRu(currentTask.instruction);
      window.setTimeout(unlock, 700);
    });
  }, [currentTask, audioLocked]);

  const handlePick = useCallback(
    (item: ItemDef) => {
      if (!currentTask || audioLocked || feedback || readyToProceed) return;
      if (item.id === currentTask.correctItemId) {
        setFeedback({ itemId: item.id, kind: "ok" });
        setCorrectCount((c) => c + 1);
        window.setTimeout(() => {
          setFeedback(null);
          setPopup("ok");
          window.setTimeout(() => setPopup(null), 450);
          setReadyToProceed(true);
        }, 550);
        return;
      }

      setIncorrectCount((c) => c + 1);
      setFeedback({ itemId: item.id, kind: "bad" });
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      window.setTimeout(() => {
        setFeedback(null);
        if (nextWrong >= MAX_WRONG) {
          setPopup("bad");
          window.setTimeout(() => setPopup(null), 450);
          setReadyToProceed(true);
        }
      }, 550);
    },
    [currentTask, audioLocked, feedback, readyToProceed, wrongCount],
  );

  const goNext = useCallback(() => {
    setTaskIndex((i) => Math.min(tasks.length - 1, i + 1));
  }, [tasks.length]);

  const handleLevelChange = (next: number) => {
    stopPlayback(playbackRef);
    setLevelIndex(next);
    setTaskIndex(0);
  };

  if (!LEVELS_RAW.length || !items.length || !tasks.length || !currentTask) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-8 text-center shadow">
        <p className="text-slate-600">Нет данных для теста.</p>
      </div>
    );
  }

  const gridClass = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:gap-5";

  return (
    <div
      className={[
        "mx-auto max-w-5xl",
        "h-full min-h-0 w-full px-3 pt-3 pb-6",
        "flex flex-col",
        "overflow-hidden",
      ].join(" ")}
    >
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
            value={levelIndex}
            onChange={(e) => handleLevelChange(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Уровень сложности"
          >
            {LEVELS_RAW.map((_, i) => (
              <option key={i} value={i}>
                {levelTitle(i)}
              </option>
            ))}
          </select>
          <select
            value={taskIndex}
            onChange={(e) => setTaskIndex(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {tasks.map((t, idx) => (
              <option key={`${levelIndex}-${t.id}`} value={idx}>
                Задание {idx + 1}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {taskIndex + 1} из {tasks.length}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-semibold text-green-600">✓ {correctCount}</span>
          <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
          <span className="font-mono">{formatTime(elapsedMs)}</span>
          <button
            type="button"
            onClick={finishTest}
            className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
          >
            Завершить тест
          </button>
        </div>
      </div>

      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div
            className={[
              "rounded-full p-8 text-6xl text-white",
              popup === "ok" ? "bg-green-500" : "bg-red-500",
            ].join(" ")}
          >
            {popup === "ok" ? "✓" : "✗"}
          </div>
        </div>
      )}

      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
          Покажи предмет
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-lg md:p-6">
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            disabled={Boolean(audioLocked || feedback || readyToProceed)}
            onClick={playTaskAudio}
            className={[
              "inline-flex items-center justify-center gap-3 rounded-full px-6 py-3 text-base font-semibold text-white transition-colors",
              "bg-green-500",
              audioLocked || feedback || readyToProceed
                ? "cursor-not-allowed opacity-80"
                : "hover:bg-green-600",
            ]
              .filter(Boolean)
              .join(" ")}
            style={
              audioLocked
                ? {
                    animation: "listenGlow 1.2s ease-in-out infinite",
                    willChange: "transform, filter, box-shadow, background-color",
                  }
                : undefined
            }
            aria-label="Послушайте"
          >
            <span>Послушайте</span>
            <span aria-hidden className="text-xl">
              🔊
            </span>
          </button>
        </div>

        <div className={[gridClass, "min-h-0 flex-1 auto-rows-fr overflow-hidden"].join(" ")}>
          {grid.map((item) => {
            const src = mediaUrl(`images/${item.image}`);
            const fb = feedback?.itemId === item.id ? feedback.kind : null;
            const ring =
              fb === "ok"
                ? "ring-4 ring-inset ring-emerald-500"
                : fb === "bad"
                  ? "ring-4 ring-inset ring-red-500"
                  : "";
            return (
              <button
                key={`${levelIndex}-${item.id}`}
                type="button"
                disabled={Boolean(audioLocked || feedback || readyToProceed)}
                onMouseUp={(e) => e.currentTarget.blur()}
                onTouchEnd={(e) => e.currentTarget.blur()}
                onClick={() => handlePick(item)}
                className={[
                  "relative h-full w-full rounded-2xl border-2 border-slate-200 bg-slate-50 shadow-md transition-transform hover:scale-[1.02] focus:outline-none disabled:pointer-events-none disabled:opacity-60",
                  ring,
                ].join(" ")}
              >
                <div className="h-full w-full overflow-hidden rounded-2xl">
                  {textFallbackIds.has(item.id) ? (
                    <div className="flex h-full w-full items-center justify-center p-4 text-center text-xl font-semibold text-slate-800">
                      {item.word}
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt={item.word}
                      className="h-full w-full object-contain p-2"
                      draggable={false}
                      onError={() =>
                        setTextFallbackIds((prev) => {
                          const next = new Set(prev);
                          next.add(item.id);
                          return next;
                        })
                      }
                      onLoad={(e) => {
                        const el = e.currentTarget;
                        if (el.naturalWidth <= 1 && el.naturalHeight <= 1) {
                          setTextFallbackIds((prev) => {
                            const next = new Set(prev);
                            next.add(item.id);
                            return next;
                          });
                        }
                      }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {readyToProceed && !isLastTask && (
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
          <button
            type="button"
            onClick={goNext}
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
            onClick={finishTest}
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
  );
}
