"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type CardDef = {
  id: number;
  name: string;
  image: string;
  audio: string;
  trueCharacteristic: string;
  characteristics: string[];
};

type PairTask = { pairId: number; cards: [CardDef, CardDef] };

const TASKS = tasksRaw as unknown as PairTask[];

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}


function CardImage({ image, alt }: { image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = `/tests/test-30-main/media/images/${image}`;
  if (failed) {
    return (
      <div className="mb-2 flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 px-2 text-center text-xs text-slate-600">
        {alt}
      </div>
    );
  }
  return (
    <div className="mb-2 aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="h-full w-full object-contain"
        draggable={false}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

type Stage = "listen" | "pickCard" | "aEtot";

type CardUiState = "idle" | "ok" | "bad" | "disabled" | "otherFocus";

export default function Test30Main({ config, onComplete }: TestComponentProps) {
  const [taskIdx, setTaskIdx] = useState(0);

  const [stage, setStage] = useState<Stage>("listen");
  const [cardsState, setCardsState] = useState<[CardUiState, CardUiState]>(["idle", "idle"]);
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);
  const [questionCharacteristic, setQuestionCharacteristic] = useState<string>("");
  const [targetIdx, setTargetIdx] = useState<0 | 1>(0);

  const [attrFlash, setAttrFlash] = useState<{ idx: number; kind: "ok" | "bad" } | null>(null);
  const [cardLabels, setCardLabels] = useState<[string | null, string | null]>([null, null]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [taskComplete, setTaskComplete] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const task = TASKS[taskIdx];

  const targetCard = task ? task.cards[targetIdx] : null;
  const otherIdx: 0 | 1 = targetIdx === 0 ? 1 : 0;
  const otherCard = task ? task.cards[otherIdx] : null;

  const canPickCards = stage === "pickCard";

  const initTask = useCallback(() => {
    if (!task) return;
    const tIdx: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
    setTargetIdx(tIdx);
    setQuestionCharacteristic(task.cards[tIdx].trueCharacteristic);
    setStage("listen");
    setCardsState(["idle", "idle"]);
    setPickedIdx(null);
    setCardLabels([null, null]);
    setAttrFlash(null);
    setIsPlaying(false);
    setTaskComplete(false);
  }, [task]);

  useEffect(() => {
    initTask();
  }, [taskIdx, initTask]);

  useEffect(() => {
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function finishTest() {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount,
      incorrectCount,
      startedAt: startedAtRef.current,
      completedAt: new Date().toISOString(),
    });
  }

  function flashCard(i: 0 | 1, kind: "ok" | "bad") {
    setCardsState((prev) => {
      const next: [CardUiState, CardUiState] = [...prev] as any;
      next[i] = kind === "ok" ? "ok" : "bad";
      return next;
    });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCardsState((prev) => {
        const next: [CardUiState, CardUiState] = [...prev] as any;
        next[i] = "idle";
        return next;
      });
      timerRef.current = null;
    }, 600);
  }

  async function playAudio(src: string) {
    const el = audioRef.current;
    if (!el) return;
    setIsPlaying(true);
    el.pause();
    el.currentTime = 0;
    el.src = src;
    const clear = () => setIsPlaying(false);
    el.addEventListener("ended", clear, { once: true });
    el.addEventListener("error", clear, { once: true });
    try {
      await el.play();
    } catch {
      clear();
    }
  }

  async function onListenClick() {
    if (!task || !targetCard) return;
    if (taskComplete) return;
    if (isPlaying) return;
    if (stage === "aEtot") {
      await playAudio(`/tests/test-30-main/media/audio/aetot.mp3`);
      return;
    }
    await playAudio(`/tests/test-30-main/media/audio/${targetCard.audio}`);
    setStage("pickCard");
  }

  function onCardClick(i: 0 | 1) {
    if (!task || !targetCard || !otherCard) return;
    if (taskComplete) return;
    if (!canPickCards) return;
    if (cardsState[i] === "disabled" || cardsState[i] === "otherFocus") return;

    const picked = task.cards[i];
    setPickedIdx(i);
    const ok = picked.trueCharacteristic === questionCharacteristic;
    if (!ok) {
      setIncorrectCount((c) => c + 1);
      flashCard(i, "bad");
      return;
    }

    setCorrectCount((c) => c + 1);
    setCardLabels((prev) => {
      const next: [string | null, string | null] = [...prev];
      next[i] = questionCharacteristic;
      return next;
    });
    // зелёная вспышка, потом: выбранная — с подписью, другая — синяя рамка
    setCardsState((_) => (i === 0 ? ["ok", "idle"] : ["idle", "ok"]));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCardsState(i === 0 ? ["disabled", "otherFocus"] : ["otherFocus", "disabled"]);
      setStage("aEtot");
      timerRef.current = null;
    }, 650);
  }

  function onAttrPick(text: string) {
    if (!otherCard) return;
    if (taskComplete) return;
    const ok = text === otherCard.trueCharacteristic;
    if (!ok) {
      setIncorrectCount((c) => c + 1);
      setAttrFlash({ idx: otherCard.characteristics.indexOf(text), kind: "bad" });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setAttrFlash(null);
        timerRef.current = null;
      }, 550);
      return;
    }

    setCorrectCount((c) => c + 1);
    setCardLabels((prev) => {
      const next: [string | null, string | null] = [...prev];
      next[otherIdx] = otherCard.trueCharacteristic;
      return next;
    });
    setAttrFlash({ idx: otherCard.characteristics.indexOf(text), kind: "ok" });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setAttrFlash(null);
      setTaskComplete(true);
      timerRef.current = null;
    }, 650);
  }

  if (!task || !targetCard || !otherCard) return null;

  const isLastTask = taskIdx >= TASKS.length - 1;

  const handleNextTask = () => {
    if (!taskComplete || isLastTask) return;
    setTaskIdx((i) => i + 1);
  };

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      <audio ref={audioRef} />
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
      {/* Header (same card as test-02-main) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={taskIdx}
            onChange={(e) => setTaskIdx(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {TASKS.map((t, idx) => (
              <option key={t.pairId} value={idx}>
                Задание {idx + 1}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {taskIdx + 1} из {TASKS.length}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-semibold text-green-600">✓ {correctCount}</span>
          <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
          <span className="font-mono">{formatTime(Math.floor(elapsedMs / 1000))}</span>
          <button
            type="button"
            onClick={finishTest}
            className="rounded-full border-0 bg-[#5540F0] px-8 py-2.5 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90"
          >
            Завершить тест
          </button>
        </div>
      </div>

      {/* Instruction (same block style as test-02-main) */}
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
          Найди
        </div>
      </div>

      <div className="mx-auto mb-6 max-w-3xl rounded-2xl border border-gray-200 bg-white p-4 shadow md:p-6">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onListenClick}
            disabled={taskComplete}
            className={[
              "inline-flex items-center justify-center gap-3 rounded-full px-8 py-4 text-xl font-semibold text-white transition-colors",
              "bg-green-500",
              taskComplete ? "cursor-not-allowed opacity-50" : "",
              !taskComplete && !isPlaying ? "hover:bg-green-600" : "",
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
            <span aria-hidden className="text-2xl">
              🔊
            </span>
          </button>
        </div>
      </div>

      {stage === "aEtot" && otherCard && (
        <div className="mx-auto mb-6 max-w-3xl rounded-2xl border border-gray-200 bg-white p-4 shadow md:p-6">
          <div className="mb-3 text-center text-lg font-extrabold text-gray-900">А этот?</div>
          <div className="flex flex-wrap justify-center gap-2">
            {otherCard.characteristics.map((ch, idx) => {
              const flash =
                attrFlash && attrFlash.idx === idx ? (attrFlash.kind === "ok" ? "ok" : "bad") : null;
              const cls =
                flash === "ok"
                  ? "border-green-500 bg-green-100 text-green-900"
                  : flash === "bad"
                    ? "border-red-500 bg-red-100 text-red-900"
                    : "border-gray-200 bg-white text-gray-900 hover:border-indigo-400";
              return (
                <button
                  key={`${idx}-${ch}`}
                  type="button"
                  disabled={taskComplete}
                  onClick={() => onAttrPick(ch)}
                  className={[
                    "rounded-full border-2 px-4 py-2 text-base font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    cls,
                  ].join(" ")}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mx-auto mb-5 grid max-w-3xl grid-cols-2 gap-4">
        {task.cards.map((c, iRaw) => {
            const i = iRaw as 0 | 1;
            const st = cardsState[i];
            const label = cardLabels[i];
            const frame = label
              ? "border-green-500 bg-green-50 ring-2 ring-green-400"
              : st === "ok"
                ? "border-green-500 bg-green-50 ring-2 ring-green-400"
                : st === "bad"
                  ? "border-red-500 bg-red-50 ring-2 ring-red-400"
                  : st === "otherFocus"
                    ? "border-blue-500 bg-white ring-2 ring-blue-400"
                    : st === "disabled"
                      ? "border-gray-200 bg-gray-100 opacity-60"
                      : "border-gray-200 bg-white";
            const disabled = taskComplete || !canPickCards || st === "disabled" || st === "otherFocus";
            return (
              <button
                key={c.id}
                type="button"
                disabled={disabled}
                aria-label={c.name}
                onClick={() => onCardClick(i)}
                className={[
                  "flex flex-col rounded-2xl border-2 p-3 text-left shadow-sm transition-colors",
                  frame,
                  disabled ? "cursor-default" : "cursor-pointer hover:border-indigo-300",
                ].join(" ")}
              >
                <CardImage image={c.image} alt="" />
                {label ? (
                  <div className="text-center text-base font-bold text-gray-900 md:text-lg">{label}</div>
                ) : null}
              </button>
            );
          })}
      </div>

      {taskComplete && !isLastTask && (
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

      {taskComplete && isLastTask && (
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

