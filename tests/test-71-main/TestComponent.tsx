"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TestComponentProps } from "../shared/TestInterface";
import { getAudioSrc, tasks, type WordInPass } from "./tasks-data";

type PhraseSegment =
  | { type: "text"; value: string }
  | { type: "gap"; gapIndex: number };

type Phase = "listen1" | "fill1" | "feedback1" | "listen2" | "fill2" | "feedback2" | "complete";
type GapStatus = "none" | "correct" | "incorrect";

const GAP_LABEL = "________";
const FEEDBACK_MS = 1200;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeWord(value: string) {
  return value.trim().toLowerCase();
}

function parsePhraseSegments(phraseWithPass: string): PhraseSegment[] {
  const segments: PhraseSegment[] = [];
  let gapIndex = 0;
  for (const token of phraseWithPass.split(" ")) {
    if (token === "_") {
      segments.push({ type: "gap", gapIndex: gapIndex++ });
    } else {
      segments.push({ type: "text", value: token });
    }
  }
  return segments;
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
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ru-RU";
    utterance.rate = 0.85;
    synth.speak(utterance);
  } catch {
    // ignore
  }
}

function speechDurationMs(text: string) {
  return Math.min(8000, 900 + text.length * 90);
}

function createFilledState(wordsInPass: WordInPass[]) {
  return Array(wordsInPass.length).fill(null) as (string | null)[];
}

function createGapStatus(wordsInPass: WordInPass[]) {
  return Array(wordsInPass.length).fill("none") as GapStatus[];
}

function createLockedState(wordsInPass: WordInPass[]) {
  return Array(wordsInPass.length).fill(false);
}

export default function Test71Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("listen1");
  const [filled, setFilled] = useState<(string | null)[]>(() =>
    createFilledState(tasks[0]?.wordsInPass ?? []),
  );
  const [gapStatus, setGapStatus] = useState<GapStatus[]>(() =>
    createGapStatus(tasks[0]?.wordsInPass ?? []),
  );
  const [lockedCorrect, setLockedCorrect] = useState<boolean[]>(() =>
    createLockedState(tasks[0]?.wordsInPass ?? []),
  );
  const [openGapIndex, setOpenGapIndex] = useState<number | null>(null);
  const [gapOptions, setGapOptions] = useState<Record<number, string[]>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef(0);
  const feedbackTimerRef = useRef<number | null>(null);

  const task = tasks[taskIndex];
  const wordsInPass = task?.wordsInPass ?? [];
  const segments = useMemo(
    () => parsePhraseSegments(task?.phraseWithPass ?? ""),
    [task?.phraseWithPass],
  );
  const isLastTask = taskIndex >= tasks.length - 1;

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const resetTaskState = useCallback(() => {
    clearFeedbackTimer();
    setPhase("listen1");
    setFilled(createFilledState(wordsInPass));
    setGapStatus(createGapStatus(wordsInPass));
    setLockedCorrect(createLockedState(wordsInPass));
    setOpenGapIndex(null);
    setGapOptions({});
    setIsPlaying(false);
    setReadyToProceed(false);
    stopPlayback(playbackRef);
  }, [clearFeedbackTimer, wordsInPass]);

  useEffect(() => {
    resetTaskState();
  }, [taskIndex, resetTaskState]);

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
      clearFeedbackTimer();
      stopPlayback(playbackRef);
    },
    [clearFeedbackTimer],
  );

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

  const handleTaskSelect = (nextIndex: number) => {
    setTaskIndex(nextIndex);
  };

  const goNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setTaskIndex((i) => i + 1);
  };

  const playPhrase = useCallback(() => {
    if (!task) return;
    const token = ++playTokenRef.current;

    const finish = () => {
      if (playTokenRef.current !== token) return;
      setIsPlaying(false);
      setPhase((current) => {
        if (current === "listen1") return "fill1";
        if (current === "listen2") return "fill2";
        return current;
      });
    };

    const playSpeech = () => {
      if (playTokenRef.current !== token) return;
      speakRu(task.phrase);
      window.setTimeout(finish, speechDurationMs(task.phrase));
    };

    stopPlayback(playbackRef);
    flushSync(() => setIsPlaying(true));

    const audio = new Audio(getAudioSrc(task.audio));
    playbackRef.current = audio;
    const playStartedAt = performance.now();

    audio.addEventListener(
      "ended",
      () => {
        if (playbackRef.current !== audio) return;
        playbackRef.current = null;
        if (performance.now() - playStartedAt < 200) {
          playSpeech();
          return;
        }
        finish();
      },
      { once: true },
    );
    audio.addEventListener(
      "error",
      () => {
        if (playbackRef.current !== audio) return;
        playbackRef.current = null;
        playSpeech();
      },
      { once: true },
    );
    void audio.play().catch(() => {
      if (playbackRef.current === audio) playbackRef.current = null;
      playSpeech();
    });
  }, [task]);

  const handleListen = () => {
    if (!task || isPlaying || readyToProceed) return;
    if (phase !== "listen1" && phase !== "listen2") return;
    playPhrase();
  };

  const validateFilled = useCallback(
    (values: (string | null)[]) => {
      return wordsInPass.map((item, index) =>
        normalizeWord(values[index] ?? "") === normalizeWord(item.correctWord),
      );
    },
    [wordsInPass],
  );

  const runValidation = useCallback(
    (round: 1 | 2) => {
      const results = validateFilled(filled);

      if (round === 1 && results.every(Boolean)) {
        setCorrectCount((c) => c + results.length);
        setLockedCorrect(results);
        setFilled(wordsInPass.map((item) => item.correctWord));
        setOpenGapIndex(null);
        setGapStatus(createGapStatus(wordsInPass));
        setPhase("complete");
        setReadyToProceed(true);
        return;
      }

      const nextStatus = results.map((ok) => (ok ? "correct" : "incorrect")) as GapStatus[];

      let addedCorrect = 0;
      let addedIncorrect = 0;
      if (round === 2) {
        results.forEach((ok) => {
          if (ok) addedCorrect += 1;
          else addedIncorrect += 1;
        });
        setCorrectCount((c) => c + addedCorrect);
        setIncorrectCount((c) => c + addedIncorrect);
      }

      setGapStatus(nextStatus);
      setOpenGapIndex(null);
      setPhase(round === 1 ? "feedback1" : "feedback2");

      clearFeedbackTimer();
      feedbackTimerRef.current = window.setTimeout(() => {
        if (round === 1) {
          const nextLocked = results;
          setLockedCorrect(nextLocked);
          setFilled(
            wordsInPass.map((item, index) =>
              nextLocked[index] ? item.correctWord : null,
            ),
          );
          setGapStatus(createGapStatus(wordsInPass));
          setPhase("listen2");
          return;
        }

        setPhase("complete");
        setReadyToProceed(true);
      }, FEEDBACK_MS);
    },
    [clearFeedbackTimer, filled, validateFilled, wordsInPass],
  );

  useEffect(() => {
    if (phase !== "fill1" && phase !== "fill2") return;
    if (openGapIndex !== null) return;

    const allReady = wordsInPass.every((_, index) => {
      if (phase === "fill2" && lockedCorrect[index]) return true;
      return filled[index] !== null;
    });

    if (!allReady) return;
    runValidation(phase === "fill1" ? 1 : 2);
  }, [filled, lockedCorrect, openGapIndex, phase, runValidation, wordsInPass]);

  const handleGapClick = (gapIndex: number) => {
    if (phase !== "fill1" && phase !== "fill2") return;
    if (phase === "fill2" && lockedCorrect[gapIndex]) return;
    if (isPlaying || readyToProceed) return;

    const item = wordsInPass[gapIndex];
    if (!item) return;

    setGapOptions((prev) => ({
      ...prev,
      [gapIndex]: shuffle([item.correctWord, item.incorrectWord]),
    }));
    setOpenGapIndex(gapIndex);
  };

  const handleWordSelect = (gapIndex: number, word: string) => {
    setFilled((prev) => {
      const next = [...prev];
      next[gapIndex] = word;
      return next;
    });
    setOpenGapIndex(null);
  };

  const showListenButton = phase === "listen1" || phase === "listen2";
  const showPhrase =
    phase === "fill1" ||
    phase === "feedback1" ||
    phase === "fill2" ||
    phase === "feedback2";
  const showCompletePhrase = phase === "complete";
  const completeHasErrors = gapStatus.includes("incorrect");
  const completeAllCorrect = showCompletePhrase && !completeHasErrors;

  const gapClassName = (gapIndex: number) => {
    const status = gapStatus[gapIndex];
    if (status === "correct") {
      return "border-green-500 bg-[#ecfdf5] text-slate-900";
    }
    if (status === "incorrect") {
      return "border-red-500 bg-red-50 text-slate-900";
    }
    return "border-dashed border-gray-400 bg-gray-50 text-slate-700 hover:border-indigo-400";
  };

  if (!task) return null;

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pb-2 pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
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
              disabled={isPlaying}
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
              disabled={isPlaying}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-1 shrink-0 px-1 text-center sm:mb-2">
          <div className="text-[clamp(0.875rem,2.4vw,1.75rem)] font-medium leading-tight text-slate-900">
            Послушайте фразу, заполните пропуски в предложении
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-white p-2 shadow sm:p-3 md:p-4">
          {showListenButton && (
            <div className="flex shrink-0 flex-col items-center justify-center py-4 sm:py-6">
              <button
                type="button"
                onClick={handleListen}
                disabled={isPlaying}
                className={[
                  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-lg font-semibold text-white sm:gap-3 sm:px-8 sm:py-4 sm:text-xl",
                  isPlaying ? "cursor-wait bg-green-400 opacity-80" : "bg-green-500 hover:bg-green-600",
                ].join(" ")}
                aria-label="Послушайте"
                aria-busy={isPlaying}
              >
                <span>Послушайте</span>
                <span aria-hidden className="text-xl sm:text-2xl">
                  🔊
                </span>
              </button>
            </div>
          )}

          {completeAllCorrect && (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-2 sm:p-4">
              <div className="w-full max-w-3xl rounded-xl border-2 border-green-500 bg-[#ecfdf5] px-3 py-3 text-center text-[clamp(0.875rem,2vw,1.125rem)] font-medium leading-relaxed text-slate-900 sm:rounded-2xl sm:px-5 sm:py-4">
                {task.phrase}
              </div>
            </div>
          )}

          {showCompletePhrase && completeHasErrors && (
            <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-4">
              <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 text-[clamp(0.875rem,2vw,1.125rem)] leading-relaxed text-slate-900 sm:gap-x-1.5 md:gap-x-2">
                {segments.map((segment, segmentIndex) => {
                  if (segment.type === "text") {
                    return (
                      <span key={`complete-text-${segmentIndex}`} className="font-medium">
                        {segment.value}
                      </span>
                    );
                  }

                  const gapIndex = segment.gapIndex;
                  const value = filled[gapIndex];
                  const status = gapStatus[gapIndex];

                  if (status === "incorrect") {
                    return (
                      <span
                        key={`complete-gap-${segmentIndex}`}
                        className="rounded-lg border-2 border-red-500 bg-red-50 px-2 py-1 text-sm font-semibold sm:px-3 sm:text-base"
                      >
                        {value}
                      </span>
                    );
                  }

                  return (
                    <span key={`complete-gap-${segmentIndex}`} className="font-medium">
                      {value ?? wordsInPass[gapIndex]?.correctWord}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {showPhrase && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 px-1 text-[clamp(0.875rem,2vw,1.125rem)] leading-relaxed text-slate-900 sm:gap-x-1.5 md:gap-x-2">
                {segments.map((segment, segmentIndex) => {
                  if (segment.type === "text") {
                    return (
                      <span key={`text-${segmentIndex}`} className="font-medium">
                        {segment.value}
                      </span>
                    );
                  }

                  const gapIndex = segment.gapIndex;
                  const value = filled[gapIndex];
                  const showAsText =
                    (phase === "fill2" || phase === "feedback2") && lockedCorrect[gapIndex] && value;

                  if (showAsText) {
                    return (
                      <span key={`gap-${segmentIndex}`} className="font-medium">
                        {value}
                      </span>
                    );
                  }

                  return (
                    <span key={`gap-${segmentIndex}`} className="relative inline-flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => handleGapClick(gapIndex)}
                        disabled={
                          isPlaying ||
                          readyToProceed ||
                          phase === "feedback1" ||
                          phase === "feedback2" ||
                          (phase === "fill2" && lockedCorrect[gapIndex])
                        }
                        className={[
                          "rounded-lg border-2 px-2 py-1 text-sm font-semibold transition-colors sm:px-3 sm:text-base",
                          gapClassName(gapIndex),
                        ].join(" ")}
                        aria-label={value ? `Слово ${value}` : "Пропуск в фразе"}
                      >
                        {value ?? GAP_LABEL}
                      </button>

                      {openGapIndex === gapIndex && (
                        <div className="absolute left-1/2 top-full z-10 mt-1 flex min-w-[10rem] -translate-x-1/2 flex-col gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-lg sm:min-w-[12rem]">
                          {(gapOptions[gapIndex] ?? []).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => handleWordSelect(gapIndex, option)}
                              className="rounded-md px-3 py-2 text-left text-sm font-medium text-slate-900 hover:bg-indigo-50 sm:text-base"
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {readyToProceed && !isLastTask && (
          <div className="mt-1.5 flex shrink-0 justify-center sm:mt-2">
            <button
              type="button"
              onClick={goNextTask}
              className="h-10 min-w-[10rem] rounded-full border-0 bg-[#10b981] px-6 text-lg font-normal leading-none text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:h-12 sm:min-w-[15rem] sm:text-2xl"
            >
              Дальше &gt;
            </button>
          </div>
        )}

        {readyToProceed && isLastTask && (
          <div className="mt-1.5 flex shrink-0 justify-center sm:mt-2">
            <button
              type="button"
              onClick={finishTest}
              className="h-10 min-w-[10rem] rounded-full border-0 bg-[#10b981] px-6 text-lg font-normal leading-none text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:h-12 sm:min-w-[15rem] sm:text-2xl"
            >
              Завершить
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
