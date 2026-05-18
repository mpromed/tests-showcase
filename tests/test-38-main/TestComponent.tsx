"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type WordEntry = { id: number; word: string; variants: string[]; audio: string; image: string };
type TaskPack = { id: number; words: WordEntry[] };

const TASKS = tasksRaw as unknown as TaskPack[];

const TEST_ID = "test-38-main";
const ASSET_VERSION = "2026-05-13";

type View = "level1" | "level2";
type L2Sub = "pickImage" | "pickWord";

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function clampTaskIdx(i: number) {
  if (!TASKS.length) return 0;
  return Math.max(0, Math.min(TASKS.length - 1, Math.trunc(i)));
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function mediaAudioUrl(file: string) {
  return `/tests/${TEST_ID}/media/audio/${file}?v=${ASSET_VERSION}`;
}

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
    u.rate = 1;
    synth.speak(u);
  } catch {
    // ignore
  }
}

function CardImage({ image, alt }: { image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = `/tests/${TEST_ID}/media/images/${image}?v=${ASSET_VERSION}`;
  if (failed) {
    return (
      <div className="flex h-full min-h-0 w-full min-w-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 px-3 text-center text-base font-semibold text-slate-700">
        {alt}
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0 w-full min-w-0 items-center justify-center rounded-xl bg-slate-100 p-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="max-h-full max-w-full object-contain"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export default function Test38Main({ config, onComplete }: TestComponentProps) {
  const [view, setView] = useState<View>("level1");
  const [taskIdx, setTaskIdx] = useState(0);
  const task = TASKS[taskIdx] ?? null;

  const [orderedWords, setOrderedWords] = useState<WordEntry[]>([]);
  const [targetWordId, setTargetWordId] = useState<number>(0);
  const [hasListened, setHasListened] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);
  const [wonSlot, setWonSlot] = useState<number | null>(null);
  const [l2Sub, setL2Sub] = useState<L2Sub>("pickImage");
  const [variantOrder, setVariantOrder] = useState<string[]>([]);
  const [variantWrongLabel, setVariantWrongLabel] = useState<string | null>(null);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);

  const levels = useMemo(
    () => [
      { id: "level1" as const, label: "Уровень 1" },
      { id: "level2" as const, label: "Уровень 2" },
    ],
    [],
  );

  const targetWord = useMemo(() => {
    if (!task?.words?.length) return null;
    return task.words.find((w) => w.id === targetWordId) ?? null;
  }, [task, targetWordId]);

  const otherWord = useMemo(() => {
    if (!task?.words?.length) return null;
    return task.words.find((w) => w.id !== targetWordId) ?? null;
  }, [task, targetWordId]);

  const initRound = useCallback(() => {
    stopPlayback(playbackRef);
    const t = TASKS[taskIdx];
    const pair = t?.words?.length ? t.words.slice(0, 2) : [];
    if (pair.length < 2) {
      setOrderedWords([]);
      setTargetWordId(0);
      return;
    }
    setOrderedWords(shuffle(pair));
    setTargetWordId(pickRandom(pair).id);
    setHasListened(false);
    setReadyToProceed(false);
    setWrongSlot(null);
    setWonSlot(null);
    setL2Sub("pickImage");
    setVariantOrder([]);
    setVariantWrongLabel(null);
    setIsPlaying(false);
  }, [taskIdx]);

  useEffect(() => {
    initRound();
  }, [initRound, view]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    const id = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => stopPlayback(playbackRef);
  }, []);

  function resetRunState() {
    setCorrectCount(0);
    setIncorrectCount(0);
    setTaskIdx(0);
    completedRef.current = false;
  }

  const onListen = useCallback(() => {
    if (readyToProceed) return;
    if (view === "level2" && l2Sub === "pickWord") return;
    if (!targetWord) return;
    if (isPlaying) return;

    stopPlayback(playbackRef);
    setIsPlaying(true);
    const url = mediaAudioUrl(targetWord.audio);
    const a = new Audio(url);
    playbackRef.current = a;
    const done = () => {
      if (playbackRef.current === a) playbackRef.current = null;
      setIsPlaying(false);
      setHasListened(true);
    };
    a.addEventListener("ended", done, { once: true });
    a.addEventListener(
      "error",
      () => {
        stopPlayback(playbackRef);
        speakRu(targetWord.word);
        window.setTimeout(done, 600);
      },
      { once: true },
    );
    void a.play().catch(() => {
      stopPlayback(playbackRef);
      speakRu(targetWord.word);
      window.setTimeout(done, 600);
    });
  }, [readyToProceed, view, l2Sub, targetWord, isPlaying]);

  const handleImageClick = useCallback(
    (slotIndex: number) => {
      if (readyToProceed) return;
      if (!hasListened || !orderedWords[slotIndex] || !task) return;
      if (view === "level2" && l2Sub === "pickWord") return;

      const clicked = orderedWords[slotIndex]!;
      if (clicked.id !== targetWordId) {
        setIncorrectCount((c) => c + 1);
        setWrongSlot(slotIndex);
        setFeedback("incorrect");
        window.setTimeout(() => {
          setFeedback(null);
          setWrongSlot(null);
        }, 750);
        return;
      }

      setCorrectCount((c) => c + 1);
      setWonSlot(slotIndex);
      setFeedback("correct");
      window.setTimeout(() => {
        setFeedback(null);
        if (view === "level1") {
          setReadyToProceed(true);
        } else {
          const ow = task.words.find((w) => w.id !== targetWordId);
          setVariantOrder(shuffle([...(ow?.variants ?? [])]));
          setL2Sub("pickWord");
        }
      }, 550);
    },
    [readyToProceed, hasListened, orderedWords, task, targetWordId, view, l2Sub],
  );

  const handleVariantClick = useCallback(
    (label: string) => {
      if (readyToProceed) return;
      if (view !== "level2" || l2Sub !== "pickWord" || !otherWord) return;

      if (label === otherWord.word) {
        setCorrectCount((c) => c + 1);
        setFeedback("correct");
        window.setTimeout(() => {
          setFeedback(null);
          setReadyToProceed(true);
        }, 550);
        return;
      }

      setIncorrectCount((c) => c + 1);
      setVariantWrongLabel(label);
      window.setTimeout(() => setVariantWrongLabel(null), 700);
      setFeedback("incorrect");
      window.setTimeout(() => setFeedback(null), 450);
    },
    [readyToProceed, view, l2Sub, otherWord],
  );

  function handleNextTask() {
    if (taskIdx >= TASKS.length - 1) return;
    setTaskIdx((i) => i + 1);
  }

  function finishTest() {
    if (completedRef.current) return;
    completedRef.current = true;
    const result: TestResult = {
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount,
      incorrectCount,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    onComplete(result);
  }

  if (!TASKS.length || !task || orderedWords.length < 2) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-8 text-center shadow">
        <p className="text-slate-600">Нет данных для теста.</p>
      </div>
    );
  }

  const isLastTask = taskIdx >= TASKS.length - 1;
  const targetSlotIndex = orderedWords.findIndex((w) => w.id === targetWordId);
  /** Не отключаем кнопку только из‑за isPlaying — иначе она серая и без анимации во время звука */
  const listenBlocked =
    readyToProceed || (view === "level2" && l2Sub === "pickWord");
  const listenButtonDisabled = listenBlocked || isPlaying;
  const listenGlowActive = isPlaying && !listenBlocked;
  const imagePickDisabled =
    readyToProceed || !hasListened || (view === "level2" && l2Sub === "pickWord");

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 p-2 pb-12 sm:p-4 sm:pb-[3.75rem] md:p-6 md:pb-[5.25rem]">
      <div className="mx-auto flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col">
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

        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-3 sm:gap-4 sm:p-4">
          <div className="w-full text-lg font-bold text-slate-900 sm:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={view}
              onChange={(e) => {
                const next = e.target.value as View;
                if (next !== "level1" && next !== "level2") return;
                resetRunState();
                setView(next);
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Уровень"
            >
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <select
              value={taskIdx}
              onChange={(e) => setTaskIdx(clampTaskIdx(Number(e.target.value)))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Задание"
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <span className="text-lg font-semibold">
              Задание {task.id} из {TASKS.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-6 py-2 text-sm font-normal text-white transition-[filter] hover:brightness-95 sm:px-8 sm:py-2.5 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        {feedback ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
            <div
              className={[
                "rounded-full p-8 text-6xl text-white",
                feedback === "correct" ? "bg-green-500" : "bg-red-500",
              ].join(" ")}
            >
              {feedback === "correct" ? "✓" : "✗"}
            </div>
          </div>
        ) : null}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden px-1 sm:px-2">
          <h2 className="shrink-0 text-center text-2xl font-medium text-slate-900 sm:text-3xl">Покажите…</h2>

          <div className="flex shrink-0 justify-center">
            <button
              type="button"
              onClick={onListen}
              disabled={listenButtonDisabled}
              className={[
                "inline-flex items-center justify-center gap-2 rounded-full px-8 py-3 text-base font-semibold text-white sm:py-4 sm:text-xl",
                listenBlocked ? "cursor-not-allowed bg-gray-400" : "bg-green-500 hover:bg-green-600",
                isPlaying && !listenBlocked ? "cursor-wait" : "",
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
            >
              <span>Послушайте</span>
              <span aria-hidden className="text-xl sm:text-2xl">
                🔊
              </span>
            </button>
          </div>

          <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {[0, 1].map((slot) => {
              const w = orderedWords[slot]!;
              const ring =
                wonSlot === slot
                  ? "ring-4 ring-inset ring-emerald-500"
                  : wrongSlot === slot
                    ? "ring-4 ring-inset ring-red-500"
                    : "ring-2 ring-inset ring-slate-200";

              return (
                <div key={`${task.id}-${slot}-${w.id}`} className="flex min-h-0 min-w-0 flex-col gap-2">
                  <button
                    type="button"
                    disabled={imagePickDisabled}
                    onClick={() => handleImageClick(slot)}
                    className={[
                      "relative flex aspect-square w-full min-w-0 max-w-full rounded-2xl bg-white p-1.5 text-left shadow-md transition-transform sm:p-2",
                      imagePickDisabled ? "cursor-not-allowed opacity-70" : "hover:scale-[1.01] active:scale-[0.99]",
                      ring,
                    ].join(" ")}
                  >
                    <span className="flex min-h-0 min-w-0 flex-1 flex-col">
                      <CardImage image={w.image} alt={w.word} />
                    </span>
                  </button>

                  {view === "level2" && l2Sub === "pickWord" ? (
                    <div className="min-h-[5.5rem] px-1">
                      {slot === targetSlotIndex ? (
                        <div className="rounded-lg border-2 border-emerald-500 bg-emerald-50 py-3 text-center text-lg font-bold uppercase text-slate-900">
                          {targetWord?.word}
                        </div>
                      ) : (
                        <div className="flex flex-col items-stretch gap-2">
                          <p className="text-center text-base font-medium text-slate-800">а здесь?</p>
                          <div className="flex flex-wrap justify-center gap-2">
                            {variantOrder.map((label) => (
                              <button
                                key={label}
                                type="button"
                                disabled={readyToProceed}
                                onClick={() => handleVariantClick(label)}
                                className={[
                                  "rounded-full border-2 px-4 py-2 text-sm font-semibold shadow-sm transition-colors sm:text-base",
                                  variantWrongLabel === label
                                    ? "border-red-500 bg-red-50 text-red-800"
                                    : "border-sky-400 bg-sky-50 text-slate-900 hover:border-emerald-500",
                                  readyToProceed ? "cursor-not-allowed opacity-60" : "",
                                ].join(" ")}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {readyToProceed ? (
            <div className="flex shrink-0 justify-center pt-2 sm:pt-3">
              <button
                type="button"
                onClick={isLastTask ? finishTest : handleNextTask}
                className="rounded-full px-10 py-3 text-xl font-normal text-white transition-[filter] hover:brightness-95"
                style={{
                  minWidth: 240,
                  background: "#10b981",
                  border: 0,
                  cursor: "pointer",
                }}
              >
                {isLastTask ? "Завершить" : "Дальше >"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
