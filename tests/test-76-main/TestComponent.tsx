"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  buildChoicePool,
  getAudioSrc,
  getImageSrc,
  tasks,
  type ChoiceItem,
  type TaskWord,
} from "./tasks-data";

type Level = 1 | 2;
type ImageFeedback = "ok" | "bad";

const MAX_WRONG = 2;
const FEEDBACK_MS = 700;
const IMAGE_CELL_CLASS = "h-[clamp(4.5rem,14vw,6.5rem)] w-[clamp(4.5rem,14vw,6.5rem)]";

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

function stopPlayback(ref: { current: HTMLAudioElement | null }) {
  window.speechSynthesis?.cancel();
  ref.current?.pause();
  ref.current = null;
}

function speechDurationMs(text: string) {
  return Math.min(5000, 700 + text.length * 100);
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
      window.setTimeout(finish, speechDurationMs(text) + 200);
    }
    synth.speak(utterance);
  } catch {
    window.setTimeout(() => onDone?.(), speechDurationMs(text));
  }
}

function ImageChoice({
  item,
  feedback,
  disabled,
  onClick,
}: {
  item: ChoiceItem;
  feedback?: ImageFeedback | null;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const borderClass =
    feedback === "ok"
      ? "border-green-500 bg-green-50"
      : feedback === "bad"
        ? "border-red-500 bg-red-50"
        : disabled
          ? "border-gray-200 bg-white opacity-60"
          : "border-gray-300 bg-white hover:border-indigo-400";

  const className = [
    `box-border flex ${IMAGE_CELL_CLASS} flex-col items-center justify-center gap-1 rounded-xl border-2 border-solid p-1.5 transition-colors sm:p-2`,
    borderClass,
    onClick && !disabled ? "cursor-pointer" : "cursor-default",
  ].join(" ");

  const content = (
    <>
      <img
        src={getImageSrc(item.image)}
        alt=""
        draggable={false}
        className="pointer-events-none max-h-[70%] max-w-full flex-1 object-contain select-none"
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />
      <span className="line-clamp-1 text-center text-[clamp(0.65rem,1.8vw,0.85rem)] font-medium text-slate-700">
        {item.word}
      </span>
    </>
  );

  if (!onClick || disabled) {
    return (
      <div className={className} aria-label={item.word}>
        {content}
      </div>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className} aria-label={item.word}>
      {content}
    </button>
  );
}

export default function Test76Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [level, setLevel] = useState<Level>(1);
  const [activeLevel, setActiveLevel] = useState<Level>(1);
  const [stepIndex, setStepIndex] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [gridOrder, setGridOrder] = useState<ChoiceItem[]>([]);
  const [showImages, setShowImages] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [choicesLocked, setChoicesLocked] = useState(false);
  const [imageFeedback, setImageFeedback] = useState<Record<string, ImageFeedback>>({});
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef(0);
  const seqCancelRef = useRef<(() => void) | null>(null);

  const task = tasks[taskIndex];
  const words = useMemo(() => task?.words ?? [], [task]);
  const isLastTask = taskIndex >= tasks.length - 1;

  const instruction = level === 1 ? "Нажмите по порядку" : "Выберите и нажмите по порядку";

  const gridClass = useMemo(() => {
    const n = gridOrder.length;
    if (n <= 3) return "grid w-full max-w-2xl grid-cols-3 gap-3 sm:gap-4";
    return "grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4";
  }, [gridOrder.length]);

  const resetRound = useCallback(
    (forTask = task, forLevel: Level = level) => {
      if (!forTask) return;
      seqCancelRef.current?.();
      seqCancelRef.current = null;
      stopPlayback(playbackRef);
      setActiveLevel(forLevel);
      setStepIndex(0);
      setWrongCount(0);
      setShowImages(false);
      setIsPlaying(false);
      setChoicesLocked(false);
      setImageFeedback({});
      setReadyToProceed(false);
      setGridOrder(shuffle(buildChoicePool(forTask, forLevel)));
    },
    [level, task],
  );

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
      seqCancelRef.current?.();
      stopPlayback(playbackRef);
    },
    [],
  );

  const playOneWord = useCallback((w: TaskWord, onDone: () => void) => {
    const token = ++playTokenRef.current;
    const url = getAudioSrc(w.audio);
    playbackRef.current?.pause();
    playbackRef.current = null;

    const finishIfCurrent = () => {
      if (playTokenRef.current !== token) return;
      if (playbackRef.current) playbackRef.current = null;
      onDone();
    };

    const a = new Audio(url);
    playbackRef.current = a;
    const playStartedAt = performance.now();

    a.addEventListener("ended", () => finishIfCurrent(), { once: true });
    a.addEventListener(
      "error",
      () => {
        if (playTokenRef.current !== token) return;
        playbackRef.current = null;
        speakRu(w.word, finishIfCurrent);
      },
      { once: true },
    );
    void a.play().catch(() => {
      if (playTokenRef.current !== token) return;
      playbackRef.current = null;
      if (performance.now() - playStartedAt < 200) {
        speakRu(w.word, finishIfCurrent);
        return;
      }
      finishIfCurrent();
    });
  }, []);

  const playSequence = useCallback(
    (onCompleteSeq: () => void) => {
      if (!task) return;

      playTokenRef.current += 1;
      seqCancelRef.current?.();
      stopPlayback(playbackRef);

      let cancelled = false;
      seqCancelRef.current = () => {
        cancelled = true;
      };

      flushSync(() => {
        setIsPlaying(true);
        setShowImages(false);
        setChoicesLocked(true);
        setImageFeedback({});
      });

      let i = 0;
      const step = () => {
        if (cancelled) return;
        if (i >= words.length) {
          setIsPlaying(false);
          setChoicesLocked(false);
          setShowImages(true);
          setGridOrder(shuffle(buildChoicePool(task, activeLevel)));
          onCompleteSeq();
          return;
        }
        const w = words[i];
        i += 1;
        playOneWord(w, step);
      };
      step();
    },
    [activeLevel, playOneWord, task, words],
  );

  const finishTask = useCallback(() => {
    setReadyToProceed(true);
    setChoicesLocked(true);
    setShowImages(true);
  }, []);

  const handlePlay = () => {
    if (!task || isPlaying || readyToProceed) return;
    setStepIndex(0);
    playSequence(() => {
      setStepIndex(0);
    });
  };

  const handleImageClick = (item: ChoiceItem) => {
    if (!task || isPlaying || !showImages || choicesLocked || readyToProceed) return;

    const expected = words[stepIndex];
    if (!expected) return;

    if (item.image === expected.image) {
      setCorrectCount((c) => c + 1);
      setImageFeedback((prev) => ({ ...prev, [item.image]: "ok" }));
      setChoicesLocked(true);

      window.setTimeout(() => {
        setImageFeedback({});
        setChoicesLocked(false);

        if (stepIndex >= words.length - 1) {
          finishTask();
          return;
        }

        setStepIndex((s) => s + 1);
      }, FEEDBACK_MS);
      return;
    }

    setIncorrectCount((c) => c + 1);
    setImageFeedback({ [item.image]: "bad" });
    const nextWrong = wrongCount + 1;
    setWrongCount(nextWrong);
    setChoicesLocked(true);

    window.setTimeout(() => {
      setImageFeedback({});
      if (nextWrong >= MAX_WRONG) {
        finishTask();
        return;
      }

      setStepIndex(0);
      playSequence(() => {
        setStepIndex(0);
      });
    }, FEEDBACK_MS);
  };

  const handleLevelChange = (next: Level) => {
    seqCancelRef.current?.();
    stopPlayback(playbackRef);
    setLevel(next);
    setTaskIndex(0);
    const firstTask = tasks[0];
    if (firstTask) resetRound(firstTask, next);
  };

  const handleTaskSelect = (idx: number) => {
    const next = Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx)));
    const nextTask = tasks[next];
    seqCancelRef.current?.();
    stopPlayback(playbackRef);
    if (next === taskIndex) {
      resetRound(nextTask, level);
      return;
    }
    setTaskIndex(next);
    resetRound(nextTask, level);
  };

  const handleNextTask = () => {
    if (!readyToProceed || !task) return;
    if (!isLastTask) {
      const nextIndex = taskIndex + 1;
      const nextTask = tasks[nextIndex];
      if (!nextTask) return;
      seqCancelRef.current?.();
      stopPlayback(playbackRef);
      setTaskIndex(nextIndex);
      resetRound(nextTask, level);
      return;
    }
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

  const playBlocked = isPlaying || choicesLocked || readyToProceed;
  const playGlowActive = isPlaying && !readyToProceed;
  const imagesDisabled = isPlaying || !showImages || choicesLocked || readyToProceed;
  const nextButtonLabel = !isLastTask ? "Дальше >" : "Завершить";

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
            >
              <option value="1">Уровень 1</option>
              <option value="2">Уровень 2</option>
            </select>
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
              onClick={finishTest}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-6 sm:py-2 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.8rem,2.2vw,1.5rem)] font-medium leading-tight text-slate-900">
            {instruction}
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          <div className="flex shrink-0 flex-col items-center gap-2 py-2 sm:gap-3 sm:py-3">
            <button
              type="button"
              onClick={handlePlay}
              disabled={playBlocked}
              className={[
                "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold text-white sm:px-8 sm:py-3.5 sm:text-lg",
                playBlocked ? "cursor-not-allowed bg-green-400 opacity-70" : "bg-green-500 hover:bg-green-600",
                playGlowActive ? "cursor-wait" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={playGlowActive ? { animation: "playGlow 1.2s ease-in-out infinite" } : undefined}
              aria-label="Воспроизвести"
              aria-busy={isPlaying}
            >
              <span>Воспроизвести</span>
              <span aria-hidden className="text-xl">
                🔊
              </span>
            </button>
          </div>

          <div
            className={[
              "flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-2",
              isPlaying ? "pointer-events-none" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-busy={isPlaying}
          >
            {showImages ? (
              <div className={gridClass}>
                {gridOrder.map((item) => (
                  <ImageChoice
                    key={item.image}
                    item={item}
                    feedback={imageFeedback[item.image] ?? null}
                    disabled={imagesDisabled && !imageFeedback[item.image]}
                    onClick={() => handleImageClick(item)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-center text-sm text-slate-500 sm:text-base">
                {isPlaying ? "Слушайте цепочку слов…" : "Нажмите «Воспроизвести», чтобы начать"}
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
                {nextButtonLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
