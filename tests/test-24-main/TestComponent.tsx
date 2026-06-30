"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks, type PhraseCorrect } from "./tasks-data";

type PhraseState = {
  bank: string[];
  slots: (string | null)[];
  selectedWordIndex: number | null;
  status: "idle" | "correct" | "error";
  solved: boolean;
};

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const HINT_TO_KEYS: Record<string, (keyof PhraseCorrect)[]> = {
  "Кто?": ["who"],
  "Что делает?": ["verb"],
  "Что сделал?": ["verb"],
  "Что?": ["object"],
  "Чем?": ["tool"],
  "Где?": ["place", "where"],
  "Кому?": ["whom"],
  "Куда?": ["where_to"],
  "Из чего?": ["from_what", "tool"],
  "Какой?": ["what_kind"],
  "Какая?": ["what_kind"],
  "Какое?": ["what_kind"],
  "Какую?": ["what_kind"],
  "Как?": ["how"],
  "Когда?": ["when"],
  "С чем?": ["with_what"],
  "На что?": ["on_what"],
};

function valueForHint(correct: PhraseCorrect, hint: string): string {
  const keys = HINT_TO_KEYS[hint];
  if (!keys) return "";
  for (const key of keys) {
    const v = correct[key];
    if (v != null && v !== "") return String(v);
  }
  return "";
}

function expectedWords(correct: PhraseCorrect, hints: string[]) {
  return hints.map((h) => valueForHint(correct, h));
}

function createPhraseState(correct: PhraseCorrect, hints: string[]): PhraseState {
  const expected = expectedWords(correct, hints);
  return {
    bank: shuffle(expected),
    slots: new Array(hints.length).fill(null),
    selectedWordIndex: null,
    status: "idle",
    solved: false,
  };
}

function isPhraseCorrect(slots: (string | null)[], expected: string[]) {
  return slots.every((word, idx) => word === expected[idx]);
}

function formatAssembledPhrase(words: string[]): string {
  const text = words.filter(Boolean).join(" ").trim();
  if (!text) return "";
  const capitalized = text.charAt(0).toLocaleUpperCase("ru-RU") + text.slice(1);
  return capitalized.endsWith(".") ? capitalized : `${capitalized}.`;
}

/** Общая высота, шрифт и оформление кнопок слов и слотов. */
const TILE_BASE =
  "box-border flex min-h-[48px] items-center justify-center rounded-xl border px-5 py-3 text-[18px] font-medium leading-snug transition-colors duration-150";

export default function Test24Main({ config, onComplete }: TestComponentProps) {
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const completedRef = useRef(false);

  const currentTask = tasks[currentTaskIndex];

  const [phrasesState, setPhrasesState] = useState<PhraseState[]>(() =>
    currentTask
      ? [createPhraseState(currentTask.phrases[0].correct, currentTask.hints)]
      : [],
  );

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!currentTask) return;
    setReadyToProceed(false);
    setPhrasesState([createPhraseState(currentTask.phrases[0].correct, currentTask.hints)]);
  }, [currentTask]);

  const activePhraseIndex = useMemo(
    () => phrasesState.findIndex((p) => !p.solved),
    [phrasesState],
  );

  const phraseIndicesToShow = useMemo(() => {
    if (phrasesState.length === 0) return [];
    const top =
      activePhraseIndex === -1 ? phrasesState.length - 1 : activePhraseIndex;
    return Array.from({ length: top + 1 }, (_, i) => top - i);
  }, [phrasesState.length, activePhraseIndex]);

  const allSolved = useMemo(
    () =>
      currentTask != null &&
      phrasesState.length === currentTask.phrases.length &&
      phrasesState.every((p) => p.solved),
    [phrasesState, currentTask],
  );

  function finishTest() {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: seconds * 1000,
      correctCount,
      incorrectCount,
      startedAt: startedAtRef.current,
      completedAt: new Date().toISOString(),
    });
  }

  useEffect(() => {
    if (!allSolved) return;
    setReadyToProceed(true);
  }, [allSolved]);

  const isLastTask = currentTaskIndex >= tasks.length - 1;

  function handleNextTask() {
    if (!readyToProceed || isLastTask) return;
    setCurrentTaskIndex((i) => i + 1);
  }

  function handleBankWordClick(phraseIndex: number, wordIndex: number) {
    if (readyToProceed) return;
    const phrase = phrasesState[phraseIndex];
    if (!phrase || phrase.solved) return;

    const next = [...phrasesState];
    const isSame = phrase.selectedWordIndex === wordIndex;
    next[phraseIndex] = {
      ...phrase,
      selectedWordIndex: isSame ? null : wordIndex,
      status: phrase.status === "error" ? "idle" : phrase.status,
    };
    setPhrasesState(next);
  }

  function handleSlotClick(phraseIndex: number, slotIndex: number) {
    if (readyToProceed) return;
    const phrase = phrasesState[phraseIndex];
    if (!phrase || phrase.solved) return;

    const next = [...phrasesState];

    // Если в слоте есть слово — возвращаем обратно в банк.
    if (phrase.slots[slotIndex]) {
      const word = phrase.slots[slotIndex] as string;
      const nextSlots = [...phrase.slots];
      nextSlots[slotIndex] = null;
      next[phraseIndex] = {
        ...phrase,
        slots: nextSlots,
        bank: [...phrase.bank, word],
        selectedWordIndex: null,
        status: "idle",
      };
      setPhrasesState(next);
      return;
    }

    // Слот пустой: вставка возможна только если выбрано слово в банке.
    if (phrase.selectedWordIndex === null) return;
    const selectedIdx = phrase.selectedWordIndex;
    const selectedWord = phrase.bank[selectedIdx];
    if (!selectedWord) return;

    const nextBank = [...phrase.bank];
    nextBank.splice(selectedIdx, 1);
    const nextSlots = [...phrase.slots];
    nextSlots[slotIndex] = selectedWord;

    const filled = nextSlots.every((w) => w !== null);
    if (!filled) {
      next[phraseIndex] = {
        ...phrase,
        bank: nextBank,
        slots: nextSlots,
        selectedWordIndex: null,
        status: "idle",
      };
      setPhrasesState(next);
      return;
    }

    const expected = expectedWords(
      currentTask.phrases[phraseIndex].correct,
      currentTask.hints,
    );
    const correct = isPhraseCorrect(nextSlots, expected);

    if (correct) {
      next[phraseIndex] = {
        ...phrase,
        bank: nextBank,
        slots: nextSlots,
        selectedWordIndex: null,
        status: "correct",
        solved: true,
      };
      const nextPhraseIdx = phraseIndex + 1;
      if (nextPhraseIdx < currentTask.phrases.length) {
        next.push(
          createPhraseState(currentTask.phrases[nextPhraseIdx].correct, currentTask.hints),
        );
      }
      setPhrasesState(next);
      setCorrectCount((c) => c + 1);
      return;
    }

    next[phraseIndex] = {
      ...phrase,
      bank: nextBank,
      slots: nextSlots,
      selectedWordIndex: null,
      status: "error",
    };
    setPhrasesState(next);
    setIncorrectCount((c) => c + 1);

    window.setTimeout(() => {
      setPhrasesState((prev) => {
        const cur = prev[phraseIndex];
        if (!cur || cur.solved) return prev;
        const reset = [...prev];
        reset[phraseIndex] = createPhraseState(
          currentTask.phrases[phraseIndex].correct,
          currentTask.hints,
        );
        return reset;
      });
    }, 500);
  }

  if (!currentTask) return null;

  return (
    <div className="box-border flex h-full min-h-0 flex-col overflow-hidden bg-gray-50 p-4 md:p-8">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col overflow-hidden">
        <div className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow md:mb-6">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={currentTaskIndex}
              onChange={(e) => setCurrentTaskIndex(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор задания"
              disabled={readyToProceed}
            >
              {tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {currentTask.id} из {tasks.length}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-semibold text-green-600">✓ {correctCount}</span>
            <span className="font-semibold text-red-600">✗ {incorrectCount}</span>
            <span className="font-mono">{formatTime(seconds)}</span>
            <button
              type="button"
              onClick={finishTest}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <h2 className="shrink-0 text-center text-3xl font-semibold text-slate-800">
            Составьте фразу
          </h2>

          <div className="mb-3 mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto md:mb-4">
            {phraseIndicesToShow.map((phraseIndex) => {
              const phrase = phrasesState[phraseIndex];
              if (!phrase) return null;
              const isActive = phraseIndex === activePhraseIndex;
              const expectedText = formatAssembledPhrase(
                expectedWords(currentTask.phrases[phraseIndex].correct, currentTask.hints),
              );

              const solved = phrase.solved;
              const error = phrase.status === "error";

              return (
                <div
                  key={`phrase-${phraseIndex}`}
                  className={[
                    "rounded-2xl border px-4 py-3 transition-colors duration-200",
                    solved
                      ? "border-emerald-300 bg-emerald-50"
                      : error
                        ? "border-red-300 bg-red-50"
                        : "border-gray-200 bg-white",
                  ].join(" ")}
                >
                  <div className="flex items-center">
                    {solved || !isActive ? (
                      <div className="flex-1 py-1 text-center text-[18px] leading-tight text-slate-800">{expectedText}</div>
                    ) : (
                      <div className="flex min-w-0 flex-1 flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          {phrase.bank.map((word, wordIndex) => {
                            const selected = phrase.selectedWordIndex === wordIndex;
                            return (
                              <button
                                key={`bank-${phraseIndex}-${wordIndex}-${word}`}
                                type="button"
                                onClick={() => handleBankWordClick(phraseIndex, wordIndex)}
                                disabled={!isActive}
                                className={[
                                  TILE_BASE,
                                  selected
                                    ? "border-sky-500 bg-sky-500 text-white"
                                    : "border-gray-300 bg-[#f6f6f7] text-slate-800 hover:border-sky-400",
                                ].join(" ")}
                              >
                                {word}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {currentTask.hints.map((label, slotIndex) => {
                            const filled = phrase.slots[slotIndex];
                            const hasWord = Boolean(filled);
                            return (
                              <div key={`slot-${phraseIndex}-${slotIndex}`} className="min-w-[86px]">
                                <button
                                  type="button"
                                  onClick={() => handleSlotClick(phraseIndex, slotIndex)}
                                  disabled={!isActive}
                                  className={[
                                    "box-border min-h-[62px] w-full min-w-0 rounded-xl !border-2 px-2 py-2 text-center transition-colors",
                                    error
                                      ? "!border-solid !border-red-400 bg-red-50"
                                      : hasWord
                                        ? "!border-solid !border-slate-400 bg-white hover:!border-indigo-400"
                                        : "!border-dashed !border-slate-300 bg-gray-50 hover:!border-indigo-400",
                                  ].join(" ")}
                                >
                                  <div className="text-[10px] font-semibold leading-tight text-gray-400">
                                    {label}
                                  </div>
                                  <div className="text-sm font-bold leading-tight text-gray-900">
                                    {filled ?? "—"}
                                  </div>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {readyToProceed && !isLastTask && (
            <div className="shrink-0" style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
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
            <div className="shrink-0" style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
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
    </div>
  );
}

