"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type WordDef = { text: string; audio: string };
type ActionDef = { text: string; audio: string; is_correct: boolean };
type TaskDef = { id: number; image: string; word: WordDef; actions: ActionDef[] };

const TASKS = tasksRaw as unknown as TaskDef[];

type View = "level1" | "level2";
type Level2Stage = "yesno" | "pickAction";

function clampIndex(idx: number) {
  if (Number.isNaN(idx) || !Number.isFinite(idx)) return 0;
  return Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx)));
}

function pickRandom<T>(arr: readonly T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function speakOnce(text: string) {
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

async function playHtmlAudioOrSpeak(
  audioEl: HTMLAudioElement,
  src: string,
  fallbackText: string,
) {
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
    // If it ended immediately due to an error, we'll still have no sound.
    // Prefer speaking in that case.
    if (audioEl.error) {
      await speakOnce(fallbackText);
    }
  } catch {
    await speakOnce(fallbackText);
  }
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

type GaplessPlayer = {
  ctx: AudioContext;
  gain: GainNode;
  stop: () => void;
};

async function playAudioSequenceGapless(
  gapless: GaplessPlayer,
  audioElFallback: HTMLAudioElement,
  items: { src: string; fallbackText: string }[],
) {
  // Try WebAudio gapless scheduling first (best effort).
  try {
    const res = await Promise.all(
      items.map(async ({ src }) => {
        const r = await fetch(src);
        const buf = await r.arrayBuffer();
        return await gapless.ctx.decodeAudioData(buf);
      }),
    );

    // Stop previous playback (if any) and start new.
    gapless.stop();

    let t = gapless.ctx.currentTime + 0.02;
    const sourcesNodes: AudioBufferSourceNode[] = [];
    for (const b of res) {
      const node = gapless.ctx.createBufferSource();
      node.buffer = b;
      node.connect(gapless.gain);
      node.start(t);
      sourcesNodes.push(node);
      t += b.duration;
    }

    let stopped = false;
    gapless.stop = () => {
      if (stopped) return;
      stopped = true;
      for (const n of sourcesNodes) {
        try {
          n.stop();
        } catch {
          // ignore
        }
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    };

    await new Promise<void>((resolve) => {
      const last = sourcesNodes[sourcesNodes.length - 1];
      if (!last) resolve();
      else last.addEventListener("ended", () => resolve(), { once: true });
    });
    return;
  } catch {
    // If decoding fails (e.g. placeholder mp3), fallback to HTMLAudio sequential.
  }

  for (const it of items) {
    await playHtmlAudioOrSpeak(audioElFallback, it.src, it.fallbackText);
  }
}

export default function Test31Main({ config, onComplete }: TestComponentProps) {
  const testId = config.id;
  const [view, setView] = useState<View>("level1");

  const [taskIdx, setTaskIdx] = useState(0);
  const task = TASKS[taskIdx] || null;

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);

  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const gaplessRef = useRef<GaplessPlayer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  /** Ответ по заданию дан; ждём «Дальше» или «Завершить» */
  const [readyToProceed, setReadyToProceed] = useState(false);
  /** 0 — первая попытка, 1 — вторая (после первой ошибки) */
  const [answerAttempt, setAnswerAttempt] = useState(0);

  const [hasListenedLevel1, setHasListenedLevel1] = useState(false);
  /** Level 2, этап «да/нет»: кнопки только после прослушивания пары «слово + действие» */
  const [hasListenedLevel2YesNo, setHasListenedLevel2YesNo] = useState(false);
  const [level2Stage, setLevel2Stage] = useState<Level2Stage>("yesno");
  const [level2PickSolved, setLevel2PickSolved] = useState(false);
  const [pickedActionAudio, setPickedActionAudio] = useState<string | null>(null);

  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  const levels = useMemo(
    () => [
      { id: "level1" as const, label: "Уровень 1" },
      { id: "level2" as const, label: "Уровень 2" },
    ],
    [],
  );

  const allowedActions = useMemo(() => {
    if (!task) return [];
    if (view === "level1") return task.actions.slice(0, 2);
    if (view === "level2") return task.actions.slice(0, 3);
    return [];
  }, [task, view]);

  const pickedAction = useMemo(() => {
    if (!task) return null;
    if (view !== "level1" && view !== "level2") return null;
    if (!allowedActions.length) return null;

    const audio = pickedActionAudio;
    if (!audio) return null;
    return allowedActions.find((a) => a.audio === audio) || null;
  }, [task, view, allowedActions, pickedActionAudio]);

  const correctAction = useMemo(() => {
    if (!task) return null;
    return task.actions.find((a) => a.is_correct) || null;
  }, [task]);

  function getAllowedActionsForTask(t: TaskDef, v: View) {
    if (v === "level1") return t.actions.slice(0, 2);
    if (v === "level2") return t.actions.slice(0, 3);
    return [];
  }

  function resetRunState() {
    setCorrectCount(0);
    setIncorrectCount(0);
    setTaskIdx(0);
    setReadyToProceed(false);
    setFeedback(null);
    setHasListenedLevel1(false);
    setHasListenedLevel2YesNo(false);
    setLevel2Stage("yesno");
    setLevel2PickSolved(false);
    setPickedActionAudio(null);
    setAnswerAttempt(0);
    completedRef.current = false;
  }

  function initTaskState() {
    setReadyToProceed(false);
    setFeedback(null);
    setHasListenedLevel1(false);
    setHasListenedLevel2YesNo(false);
    setLevel2Stage("yesno");
    setLevel2PickSolved(false);
    setIsPlaying(false);
    setAnswerAttempt(0);
    if (!task) {
      setPickedActionAudio(null);
      return;
    }
    if (view === "level1" || view === "level2") {
      const allowed = getAllowedActionsForTask(task, view);
      const random = allowed.length ? pickRandom(allowed) : null;
      setPickedActionAudio(random?.audio ?? null);
    } else {
      setPickedActionAudio(null);
    }
  }

  useEffect(() => {
    initTaskState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, taskIdx]);

  useEffect(() => {
    const el = audioRef.current;
    const gapless = gaplessRef.current;
    return () => {
      if (el) {
        el.pause();
        el.src = "";
      }

      if (gapless) {
        gapless.stop();
        gapless.gain.disconnect();
        void gapless.ctx.close().catch(() => {});
      }
      gaplessRef.current = null;
    };
  }, []);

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

  function showVerdict(isCorrect: boolean) {
    setFeedback(isCorrect ? "correct" : "incorrect");
    window.setTimeout(() => setFeedback(null), 900);
  }

  function handleNextTask() {
    if (taskIdx >= TASKS.length - 1) return;
    setTaskIdx((i) => i + 1);
  }

  async function onListenClick() {
    if (!task) return;
    if (readyToProceed) return;
    const el = audioRef.current;
    if (!el) return;

    if (isPlaying) return;

    if (!gaplessRef.current) {
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = 1;
      gain.connect(ctx.destination);
      gaplessRef.current = { ctx, gain, stop: () => {} };
    }
    const gapless = gaplessRef.current;
    if (!gapless) return;
    if (gapless.ctx.state === "suspended") {
      await gapless.ctx.resume().catch(() => {});
    }

    setIsPlaying(true);
    try {
      if (view === "level2" && level2Stage === "pickAction") {
        await playAudioSequenceGapless(gapless, el, [
          {
            src: `/tests/${testId}/media/audio/${task.word.audio}`,
            fallbackText: task.word.text,
          },
        ]);
        return;
      }

      let actionToPlay = pickedAction;
      if (!actionToPlay) {
        // Safety net: on very fast clicks after entering the level,
        // the state may not be initialized yet.
        const allowed = getAllowedActionsForTask(task, view);
        const random = allowed.length ? pickRandom(allowed) : null;
        if (!random) return;
        actionToPlay = random;
        setPickedActionAudio(random.audio);
      }

      await playAudioSequenceGapless(gapless, el, [
        {
          src: `/tests/${testId}/media/audio/${task.word.audio}`,
          fallbackText: task.word.text,
        },
        {
          src: `/tests/${testId}/media/audio/${actionToPlay.audio}`,
          fallbackText: actionToPlay.text,
        },
      ]);
      if (view === "level1") setHasListenedLevel1(true);
      if (view === "level2" && level2Stage === "yesno") setHasListenedLevel2YesNo(true);
    } finally {
      setIsPlaying(false);
    }
  }

  function onYesNo(answer: "yes" | "no") {
    if (readyToProceed) return;
    if (!task || !pickedAction || !correctAction) return;
    if (view === "level1" && !hasListenedLevel1) return;
    if (view === "level2" && level2Stage === "yesno" && !hasListenedLevel2YesNo) return;
    if (view !== "level1" && view !== "level2") return;
    if (view === "level2" && level2Stage !== "yesno") return;
    if (view === "level2" && isPlaying) return;

    const actionIsCorrect = pickedAction.is_correct;
    const isYes = answer === "yes";
    const isCorrect = actionIsCorrect ? isYes : !isYes;

    const toPickAction =
      view === "level2" && !actionIsCorrect && answer === "no" && isCorrect;

    if (toPickAction) {
      setCorrectCount((c) => c + 1);
      setLevel2Stage("pickAction");
      setLevel2PickSolved(false);
      setAnswerAttempt(0);
      return;
    }

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      showVerdict(true);
      setReadyToProceed(true);
      return;
    }

    setIncorrectCount((c) => c + 1);
    showVerdict(false);
    if (answerAttempt === 0) {
      setAnswerAttempt(1);
      return;
    }
    setReadyToProceed(true);
  }

  function onPickAction(actionAudio: string) {
    if (view !== "level2") return;
    if (level2Stage !== "pickAction") return;
    if (readyToProceed) return;
    if (!task || !correctAction) return;

    const picked = task.actions.find((a) => a.audio === actionAudio) || null;
    if (!picked) return;

    const isCorrect = picked.is_correct;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setLevel2PickSolved(true);
      showVerdict(true);
      setReadyToProceed(true);
      return;
    }

    setIncorrectCount((c) => c + 1);
    showVerdict(false);
    if (answerAttempt === 0) {
      setAnswerAttempt(1);
      return;
    }
    setReadyToProceed(true);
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

  if (!task || !correctAction) return null;

  const isLastTask = taskIdx >= TASKS.length - 1;

  const yesNoDisabled =
    readyToProceed ||
    (view === "level1"
      ? !hasListenedLevel1
      : view === "level2"
        ? isPlaying || (level2Stage === "yesno" && !hasListenedLevel2YesNo)
        : false);
  const listenButtonLabel =
    view === "level2" && level2Stage === "pickAction"
      ? "Слушать слово"
      : "Слушать слово + действие";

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
            {levels.length > 1 ? (
              <select
                value={view}
                onChange={(e) => {
                  const next = e.target.value as View;
                  if (next !== "level1" && next !== "level2") return;
                  resetRunState();
                  // Initialize first task action synchronously to avoid "no sound" on fast clicks.
                  const first = TASKS[0];
                  if (first) {
                    const allowed = getAllowedActionsForTask(first, next);
                    const random = allowed.length ? pickRandom(allowed) : null;
                    setPickedActionAudio(random?.audio ?? null);
                  }
                  setView(next);
                }}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
                aria-label="Выбор уровня"
              >
                {levels.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              value={taskIdx}
              onChange={(e) => setTaskIdx(clampIndex(Number(e.target.value)))}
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
              <p className="mb-2 sm:mb-3">
                Ответьте на вопрос
              </p>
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
                  aria-label={listenButtonLabel}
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
                <CardImage testId={testId} image={task.image} alt={task.word.text} />
              </div>
            </div>

            <div
              className={[
                "shrink-0 overflow-hidden rounded-2xl px-0 py-[10px] shadow",
                view === "level2" && level2Stage === "pickAction" && level2PickSolved
                  ? "border-2 border-green-500 bg-[#ecfdf5]"
                  : "border border-gray-200 bg-white",
              ].join(" ")}
            >
            {view === "level2" && level2Stage === "pickAction" && level2PickSolved ? (
              <div className="px-4 py-3 text-center text-base font-semibold text-slate-900 sm:px-6 sm:py-4 sm:text-lg md:text-xl">
                {task.word.text} {correctAction.text}
              </div>
            ) : view === "level2" && level2Stage === "pickAction" ? (
              <div className="px-2 py-0 sm:px-4 md:px-6">
                <div className="mb-2 text-center text-base font-extrabold text-slate-900 sm:mb-3 sm:text-lg md:text-xl">
                  {task.word.text}...
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 sm:gap-3">
                  {task.actions.slice(0, 3).map((a) => (
                    <button
                      key={a.audio}
                      type="button"
                      disabled={readyToProceed}
                      onClick={() => onPickAction(a.audio)}
                      className={[
                        "rounded-full border-2 border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 shadow-sm transition-colors sm:px-6 sm:py-3 sm:text-base",
                        readyToProceed
                          ? "cursor-not-allowed opacity-60"
                          : "hover:border-indigo-400",
                      ].join(" ")}
                    >
                      {a.text}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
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
                    yesNoDisabled
                      ? "cursor-not-allowed bg-gray-200 text-gray-500"
                      : "bg-rose-600 text-white hover:bg-rose-700",
                  ].join(" ")}
                >
                  Нет
                </button>
              </div>
            )}
          </div>
        </div>

          {readyToProceed ? (
            <div className="shrink-0 border-t border-gray-200/60 pt-2 sm:pt-2.5" style={{ display: "flex", justifyContent: "center" }}>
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

