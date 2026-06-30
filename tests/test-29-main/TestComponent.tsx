"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import tasksData from "./tasks.json";

type ItemDef = { image: string; sentence: string[]; correct: string };
type TaskDef = { items: ItemDef[]; wordBank: string[] };
type LevelDef = { level: number; tasks: TaskDef[] };
type DataRoot = { levels: LevelDef[] };

const DATA = tasksData as DataRoot;
type LevelIndex = 0 | 1 | 2;

type CardPlayState = {
  placedWord: string | null;
  lockedCorrect: boolean;
  checkResult: "correct" | "incorrect" | null;
};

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

function buildInitialCardStates(count: number): CardPlayState[] {
  return Array.from({ length: count }, () => ({
    placedWord: null,
    lockedCorrect: false,
    checkResult: null,
  }));
}

function readyForBatchCheck(items: ItemDef[], cardStates: CardPlayState[]) {
  if (cardStates.length !== items.length) return false;
  const editableIndices = items
    .map((_, i) => i)
    .filter((i) => !cardStates[i]?.lockedCorrect);
  if (editableIndices.length === 0) return false;
  return editableIndices.every((i) => {
    const st = cardStates[i];
    return Boolean(st?.placedWord) && st.checkResult === null;
  });
}

/** Слова из wordBank, которые ещё не стоят в слотах. */
function computeAvailableBank(wordBank: string[], cardStates: CardPlayState[]) {
  const pool = [...wordBank];
  for (const st of cardStates) {
    if (!st.placedWord) continue;
    const idx = pool.indexOf(st.placedWord);
    if (idx !== -1) pool.splice(idx, 1);
  }
  return pool;
}

function CardImage({ image, alt }: { image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = `/tests/test-29-main/media/images/${image}`;
  if (failed) {
    return (
      <div className="mb-2 flex aspect-[4/3] max-h-64 items-center justify-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 px-2 text-center text-xs text-slate-600">
        {alt}
      </div>
    );
  }
  return (
    <div className="mb-2 aspect-[4/3] max-h-64 w-full overflow-hidden rounded-xl bg-slate-100">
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

export default function Test29Main({ config, onComplete }: TestComponentProps) {
  const [levelIdx, setLevelIdx] = useState<LevelIndex>(0);
  const [taskIdx, setTaskIdx] = useState(0);

  const [cardStates, setCardStates] = useState<CardPlayState[]>([]);
  const [bank, setBank] = useState<string[]>([]);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);
  const [isValidating, setIsValidating] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const clearIncorrectTimerRef = useRef<number | null>(null);
  const isValidatingRef = useRef(false);

  const levelDef = DATA.levels[levelIdx];
  const currentTask = levelDef?.tasks[taskIdx];

  const initTask = useCallback(() => {
    if (!currentTask) return;
    setCardStates(buildInitialCardStates(currentTask.items.length));
    setBank(shuffle([...currentTask.wordBank]));
    setSelectedWord(null);
    setAttemptCount(0);
    setIsValidating(false);
    isValidatingRef.current = false;
    setReadyToProceed(false);
    if (clearIncorrectTimerRef.current != null) {
      window.clearTimeout(clearIncorrectTimerRef.current);
      clearIncorrectTimerRef.current = null;
    }
  }, [currentTask]);

  useEffect(() => {
    initTask();
  }, [levelIdx, taskIdx, initTask]);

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
      if (clearIncorrectTimerRef.current != null) {
        window.clearTimeout(clearIncorrectTimerRef.current);
      }
    };
  }, []);

  const canPlace = !isValidating && !readyToProceed;

  const validateAll = useCallback(() => {
    if (isValidatingRef.current || !currentTask || isValidating || readyToProceed) return;
    if (!readyForBatchCheck(currentTask.items, cardStates)) return;

    isValidatingRef.current = true;
    setIsValidating(true);
    setSelectedWord(null);

    let allCorrect = true;
    const nextStates = [...cardStates];
    let newlyCorrect = 0;

    currentTask.items.forEach((item, i) => {
      const current = nextStates[i];
      if (!current || current.lockedCorrect) return;

      const isCorrect = current.placedWord === item.correct;
      if (!isCorrect) allCorrect = false;
      else newlyCorrect += 1;

      nextStates[i] = {
        placedWord: current.placedWord,
        lockedCorrect: isCorrect,
        checkResult: isCorrect ? "correct" : "incorrect",
      };
    });

    if (newlyCorrect > 0) setCorrectCount((c) => c + newlyCorrect);
    setCardStates(nextStates);

    if (allCorrect) {
      window.setTimeout(() => {
        isValidatingRef.current = false;
        setIsValidating(false);
        setReadyToProceed(true);
      }, 900);
      return;
    }

    if (attemptCount === 0) {
      setIncorrectCount((c) => c + 1);
      if (clearIncorrectTimerRef.current != null) {
        window.clearTimeout(clearIncorrectTimerRef.current);
      }
      clearIncorrectTimerRef.current = window.setTimeout(() => {
        setCardStates((prev) => {
          const cleared = prev.map((st) =>
            st.lockedCorrect
              ? st
              : { placedWord: null, lockedCorrect: false, checkResult: null },
          );
          setBank(shuffle(computeAvailableBank(currentTask.wordBank, cleared)));
          return cleared;
        });
        setAttemptCount(1);
        isValidatingRef.current = false;
        setIsValidating(false);
        clearIncorrectTimerRef.current = null;
      }, 1000);
      return;
    }

    window.setTimeout(() => {
      isValidatingRef.current = false;
      setIsValidating(false);
      setReadyToProceed(true);
    }, 900);
  }, [attemptCount, cardStates, currentTask, isValidating, readyToProceed]);

  const readyToValidate = useMemo(
    () => (currentTask ? readyForBatchCheck(currentTask.items, cardStates) : false),
    [cardStates, currentTask],
  );

  useEffect(() => {
    if (!canPlace || !readyToValidate) return;
    validateAll();
  }, [canPlace, readyToValidate, validateAll]);

  function syncBankFromStates(states: CardPlayState[]) {
    if (!currentTask) return;
    setBank(shuffle(computeAvailableBank(currentTask.wordBank, states)));
  }

  function onCardClick(cardIndex: number) {
    if (!currentTask || !canPlace) return;
    const item = currentTask.items[cardIndex];
    const st = cardStates[cardIndex];
    if (!item || st?.lockedCorrect) return;

    if (!selectedWord) {
      if (st?.placedWord) {
        setCardStates((prev) => {
          const next = [...prev];
          next[cardIndex] = { placedWord: null, lockedCorrect: false, checkResult: null };
          syncBankFromStates(next);
          return next;
        });
      }
      return;
    }

    if (st?.placedWord === selectedWord) return;

    setCardStates((prev) => {
      const next = [...prev];
      next[cardIndex] = {
        placedWord: selectedWord,
        lockedCorrect: false,
        checkResult: null,
      };
      syncBankFromStates(next);
      return next;
    });
    setSelectedWord(null);
  }

  const gridColsClass = levelIdx === 2 ? "grid-cols-3" : "grid-cols-2";

  if (!levelDef || !currentTask) return null;

  const tasks = levelDef.tasks;
  const isLastTask = taskIdx >= tasks.length - 1;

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

  const handleNextTask = () => {
    if (isLastTask) return;
    setTaskIdx((i) => i + 1);
  };

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={levelIdx + 1}
            onChange={(e) => {
              setLevelIdx((Number(e.target.value) - 1) as LevelIndex);
              setTaskIdx(0);
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор уровня"
          >
            <option value={1}>Уровень 1</option>
            <option value={2}>Уровень 2</option>
            <option value={3}>Уровень 3</option>
          </select>
          <select
            value={taskIdx}
            onChange={(e) => setTaskIdx(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {tasks.map((_, idx) => (
              <option key={idx} value={idx}>
                Задание {idx + 1}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {taskIdx + 1} из {tasks.length}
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

      <h3 className="mb-4 text-center text-lg font-bold text-gray-800">
        Вставьте пропущенное слово
      </h3>

      <div className="mb-8 w-full rounded-2xl border border-gray-200 bg-white py-4 shadow md:py-6">
        <div className="flex flex-wrap justify-center gap-2">
          {bank.map((w, wi) => (
            <button
              key={`${wi}-${w}`}
              type="button"
              disabled={!canPlace}
              onClick={() => {
                if (!canPlace) return;
                setSelectedWord((s) => (s === w ? null : w));
              }}
              className={[
                "rounded-full border-2 px-5 py-2.5 text-xl font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                selectedWord === w
                  ? "border-indigo-500 bg-indigo-100 text-indigo-900"
                  : "border-gray-200 bg-white text-gray-900 hover:border-indigo-400",
              ].join(" ")}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div className={`mb-8 grid w-full gap-4 ${gridColsClass}`}>
        {currentTask.items.map((item, i) => {
          const st = cardStates[i] ?? {
            placedWord: null,
            lockedCorrect: false,
            checkResult: null,
          };
          const isCorrect = st.lockedCorrect || st.checkResult === "correct";
          const isIncorrect = st.checkResult === "incorrect";
          const frame = isCorrect
            ? "border-green-500 bg-green-50 ring-2 ring-green-400"
            : isIncorrect
              ? "border-red-500 bg-red-50 ring-2 ring-red-400"
              : "border-gray-200 bg-white";

          const w1 = item.sentence[0] ?? "";
          const w3 = item.sentence[2] ?? "";
          const alt = `${w1} … ${w3}`;
          const slotWord = st.placedWord;
          const slotLocked = st.lockedCorrect || readyToProceed;

          return (
            <button
              key={`${item.image}-${i}`}
              type="button"
              disabled={slotLocked || !canPlace}
              onClick={() => onCardClick(i)}
              className={`flex flex-col rounded-2xl border-2 p-3 text-left shadow-sm transition-colors ${frame} ${
                slotLocked || !canPlace
                  ? "cursor-default"
                  : "cursor-pointer hover:border-indigo-300"
              }`}
            >
              <CardImage image={item.image} alt={alt} />
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-center text-lg font-medium leading-snug text-gray-900 md:text-xl">
                <span className="shrink-0">{w1}</span>
                <span
                  className={[
                    "min-w-[4.5rem] rounded-lg px-2 py-1.5 font-semibold",
                    isCorrect
                      ? "border-2 border-solid border-green-400 bg-white text-gray-900"
                      : isIncorrect
                        ? "border-2 border-solid border-red-400 bg-white text-gray-900"
                        : slotWord
                          ? "border-2 border-solid border-indigo-300 bg-white text-gray-900"
                          : "border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400",
                  ].join(" ")}
                >
                  {slotWord ?? "…"}
                </span>
                <span className="shrink-0">{w3}</span>
              </div>
            </button>
          );
        })}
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
