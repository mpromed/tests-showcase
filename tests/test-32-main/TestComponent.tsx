"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type WordDef = { id: number; text: string; audio: string; image: string };
type TaskDef = { id: number; words: WordDef[] };

const TASKS = tasksRaw as unknown as TaskDef[];

const MAX_WRONG_BEFORE_SKIP = 3;
type Level = 1 | 2;
type Stage = "yesno" | "pickWord";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandomIndex(len: number) {
  return Math.floor(Math.random() * len);
}

function CardImage({ testId, image, alt }: { testId: string; image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = `/tests/${testId}/media/images/${image}`;
  if (failed) {
    return (
      <div className="flex h-full min-h-[4rem] w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50 to-sky-100 px-4 text-center text-sm font-semibold text-slate-700">
        {alt}
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="h-auto max-h-full w-full object-contain"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

async function speakOnce(text: string) {
  return new Promise<void>((resolve) => {
    try {
      const synth = window.speechSynthesis;
      if (!synth) {
        resolve();
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ru-RU";
      u.rate = 1;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      synth.cancel();
      synth.speak(u);
    } catch {
      resolve();
    }
  });
}

async function playHtmlAudioOrSpeak(audioEl: HTMLAudioElement, src: string, fallbackText: string) {
  audioEl.pause();
  audioEl.currentTime = 0;
  audioEl.src = src;
  try {
    await new Promise<void>((resolve) => {
      const onDone = () => resolve();
      const onError = () => resolve();
      audioEl.addEventListener("ended", onDone, { once: true });
      audioEl.addEventListener("error", onError, { once: true });
      void audioEl.play().catch(() => resolve());
    });
    if (audioEl.error) {
      await speakOnce(fallbackText);
    }
  } catch {
    await speakOnce(fallbackText);
  }
}

export default function Test32Main({ config, onComplete }: TestComponentProps) {
  const testId = config.id;

  const [level, setLevel] = useState<Level>(1);
  const [taskIdx, setTaskIdx] = useState(0);
  const task = TASKS[taskIdx] || null;

  const [stage, setStage] = useState<Stage>("yesno");
  const [hasListened, setHasListened] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [taskWrongAttempts, setTaskWrongAttempts] = useState(0);
  const [imageLabel, setImageLabel] = useState<string | null>(null);
  const [pickWordLabel, setPickWordLabel] = useState<string | null>(null);

  const [imageWordId, setImageWordId] = useState<number>(1);
  const [audioWordId, setAudioWordId] = useState<number>(1);
  const [shuffledWordIds, setShuffledWordIds] = useState<number[]>([]);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const allowedWords = useMemo(() => {
    if (!task) return [];
    return level === 1 ? task.words.slice(0, 2) : task.words.slice(0, 3);
  }, [task, level]);

  const imageWord = useMemo(
    () => allowedWords.find((w) => w.id === imageWordId) || allowedWords[0] || null,
    [allowedWords, imageWordId],
  );
  const audioWord = useMemo(
    () => allowedWords.find((w) => w.id === audioWordId) || allowedWords[0] || null,
    [allowedWords, audioWordId],
  );

  const isLastTask = taskIdx >= TASKS.length - 1;
  const yesNoDisabled = readyToProceed || !hasListened || isPlaying || stage !== "yesno";

  const initTaskState = useCallback(() => {
    if (!task) return;
    const w = allowedWords;
    if (!w.length) return;

    // Randomly choose image and audio sources from allowed set.
    const img = w[pickRandomIndex(w.length)]!;
    const aud = w[pickRandomIndex(w.length)]!;
    setImageWordId(img.id);
    setAudioWordId(aud.id);

    setStage("yesno");
    setHasListened(false);
    setReadyToProceed(false);
    setIsPlaying(false);
    setFeedback(null);
    setTaskWrongAttempts(0);
    setImageLabel(null);
    setPickWordLabel(null);
    setShuffledWordIds(shuffle(w.map((x) => x.id)));
  }, [task, allowedWords]);

  useEffect(() => {
    initTaskState();
  }, [initTaskState, taskIdx, level]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (el) {
        el.pause();
        el.src = "";
      }
    };
  }, []);

  function showVerdict(isCorrect: boolean) {
    setFeedback(isCorrect ? "correct" : "incorrect");
    window.setTimeout(() => setFeedback(null), 900);
  }

  function completeTaskAfterCorrect(options?: { imageLabel?: string; pickWordLabel?: string }) {
    showVerdict(true);
    if (options?.imageLabel) setImageLabel(options.imageLabel);
    if (options?.pickWordLabel) setPickWordLabel(options.pickWordLabel);
    setReadyToProceed(true);
  }

  function registerWrongAnswer() {
    setIncorrectCount((c) => c + 1);
    showVerdict(false);
    setTaskWrongAttempts((n) => {
      const next = n + 1;
      if (next >= MAX_WRONG_BEFORE_SKIP) {
        setReadyToProceed(true);
      }
      return next;
    });
  }

  async function onListenClick() {
    if (!task) return;
    if (readyToProceed) return;
    if (isPlaying) return;
    const el = audioRef.current;
    if (!el) return;

    setIsPlaying(true);
    try {
      if (level === 2 && stage === "pickWord") {
        await playHtmlAudioOrSpeak(el, `/tests/${testId}/media/audio/whatIsIt.mp3`, "Что это?");
        return;
      }

      if (!audioWord) return;
      await playHtmlAudioOrSpeak(
        el,
        `/tests/${testId}/media/audio/${audioWord.audio}`,
        audioWord.text,
      );
      setHasListened(true);
    } finally {
      setIsPlaying(false);
    }
  }

  function onYesNo(answer: "yes" | "no") {
    if (!task || !imageWord || !audioWord) return;
    if (yesNoDisabled) return;

    const match = imageWord.id === audioWord.id;
    const saidYes = answer === "yes";
    const isCorrect = match ? saidYes : !saidYes;

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      registerWrongAnswer();
      return;
    }

    // Level 1: always finish task after yes/no.
    if (level === 1) {
      completeTaskAfterCorrect({ imageLabel: imageWord.text });
      return;
    }

    // Level 2: if correct "no" => go to stage 2.
    const shouldGoStage2 = answer === "no" && isCorrect;
    if (shouldGoStage2) {
      setStage("pickWord");
      setHasListened(false);
      return;
    }

    completeTaskAfterCorrect({ imageLabel: imageWord.text });
  }

  function onPickWord(wordId: number) {
    if (!task || level !== 2 || stage !== "pickWord" || readyToProceed) return;
    if (!imageWord) return;
    const picked = allowedWords.find((w) => w.id === wordId);
    const isCorrect = wordId === imageWord.id;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      completeTaskAfterCorrect({ pickWordLabel: picked?.text ?? imageWord.text });
      return;
    }
    registerWrongAnswer();
  }

  function handleNextTask() {
    if (taskIdx >= TASKS.length - 1) return;
    setTaskIdx((i) => i + 1);
  }

  function finishTest() {
    if (completedRef.current) return;
    completedRef.current = true;
    const completedAt = new Date().toISOString();
    const startedAt = startedAtIsoRef.current || new Date().toISOString();
    const result: TestResult = {
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount,
      incorrectCount,
      startedAt,
      completedAt,
    };
    onComplete(result);
  }

  if (!task) return null;

  const stageTitle =
    level === 2 && stage === "pickWord"
      ? "Это..."
      : "Послушайте и ответьте «да», если слово подходит к картинке";

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 p-2 pb-12 sm:p-4 sm:pb-[3.75rem] md:p-6 md:pb-[5.25rem]">
      <audio ref={audioRef} />

      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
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
              value={level}
              onChange={(e) => {
                setLevel(Number(e.target.value) as Level);
                setTaskIdx(0);
                setCorrectCount(0);
                setIncorrectCount(0);
                setReadyToProceed(false);
                completedRef.current = false;
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор уровня"
            >
              <option value={1}>Уровень 1</option>
              <option value={2}>Уровень 2</option>
            </select>
            <select
              value={taskIdx}
              onChange={(e) => setTaskIdx(Number(e.target.value))}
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

          <div className="flex flex-wrap items-center gap-4">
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

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-hidden sm:gap-2">
            <div className="shrink-0 text-center text-base font-semibold text-slate-900 sm:text-xl md:text-2xl">
              <p className="mb-2 sm:mb-3">{stageTitle}</p>
              <div className="mx-auto flex w-full max-w-sm justify-center sm:max-w-none">
                <button
                  type="button"
                  onClick={onListenClick}
                  disabled={readyToProceed}
                  className={[
                    "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-base font-semibold text-white transition-colors sm:gap-3 sm:px-8 sm:py-4 sm:text-xl",
                    readyToProceed
                      ? "cursor-not-allowed bg-gray-400"
                      : ["bg-green-500", isPlaying ? "" : "hover:bg-green-600"].filter(Boolean).join(" "),
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={
                    !readyToProceed && isPlaying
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
            </div>

            <div className="flex w-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-1 shadow sm:p-2 md:p-3">
              <div className="h-full min-h-0 w-full flex-1">
                <CardImage
                  testId={testId}
                  image={imageWord?.image ?? ""}
                  alt={imageWord?.text ?? "—"}
                />
              </div>
              {imageLabel ? (
                <div className="shrink-0 pb-1 pt-2 text-center text-lg font-bold text-gray-900 sm:text-xl">
                  {imageLabel}
                </div>
              ) : null}
            </div>

            {stage === "pickWord" && level === 2 ? (
              <div className="shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-white px-0 py-[10px] shadow">
                <div className="px-2 py-0 sm:px-4 md:px-6">
                  {pickWordLabel ? (
                    <div className="text-center text-base font-extrabold text-slate-900 sm:text-lg md:text-xl">
                      Это {pickWordLabel}
                    </div>
                  ) : (
                    <>
                      <div className="mb-2 text-center text-base font-extrabold text-slate-900 sm:mb-3 sm:text-lg md:text-xl">
                        Это...
                      </div>
                      <div className="flex flex-wrap justify-center gap-1.5 sm:gap-3">
                        {shuffledWordIds.map((id) => {
                          const w = allowedWords.find((x) => x.id === id);
                          if (!w) return null;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              disabled={readyToProceed}
                              onClick={() => onPickWord(w.id)}
                              className={[
                                "rounded-full border-2 border-gray-200 bg-white px-4 py-2 text-lg font-bold text-gray-900 shadow-sm transition-colors sm:px-6 sm:py-3 sm:text-xl",
                                readyToProceed ? "cursor-not-allowed opacity-60" : "hover:border-indigo-400",
                              ].join(" ")}
                            >
                              {w.text}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-white px-0 py-[10px] shadow">
                <div className="flex justify-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    disabled={yesNoDisabled}
                    onClick={() => onYesNo("yes")}
                    className={[
                      "w-32 rounded-2xl px-3 py-2.5 text-lg font-extrabold shadow sm:w-40 sm:px-6 sm:py-4 sm:text-xl",
                      yesNoDisabled
                        ? "cursor-not-allowed bg-gray-200 text-gray-500"
                        : "bg-emerald-600 text-white hover:bg-emerald-700",
                    ].join(" ")}
                  >
                    Да
                  </button>
                  <button
                    type="button"
                    disabled={yesNoDisabled}
                    onClick={() => onYesNo("no")}
                    className={[
                      "w-32 rounded-2xl px-3 py-2.5 text-lg font-extrabold shadow sm:w-40 sm:px-6 sm:py-4 sm:text-xl",
                      yesNoDisabled ? "cursor-not-allowed bg-gray-200 text-gray-500" : "bg-rose-600 text-white hover:bg-rose-700",
                    ].join(" ")}
                  >
                    Нет
                  </button>
                </div>
              </div>
            )}
          </div>

          {readyToProceed ? (
            <div
              className="shrink-0 border-t border-gray-200/60 pt-2 sm:pt-2.5"
              style={{ display: "flex", justifyContent: "center" }}
            >
              <button
                type="button"
                onClick={isLastTask ? finishTest : handleNextTask}
                className="transition-[filter] hover:brightness-95 active:brightness-90 sm:min-w-[240px] sm:py-0"
                style={{
                  height: 46,
                  minWidth: 220,
                  padding: "0 24px",
                  borderRadius: 999,
                  background: "#10b981",
                  color: "#ffffff",
                  fontWeight: 400,
                  fontSize: 20,
                  lineHeight: 1,
                  border: "0",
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

