"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { tasks } from "./tasks-data";

type BlankToken = { kind: "blank"; id: string; correctLetter: string };
type TextToken = { kind: "text"; value: string };
type Token = BlankToken | TextToken;

type BlankState = {
  filledLetter: string | null;
  lockedCorrect: boolean;
  checkResult: "correct" | "incorrect" | null;
};

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function isSentenceStartBlank(text: string, index: number) {
  if (text[index] !== "_") return false;
  let i = index - 1;
  while (i >= 0 && text[i] === " ") i -= 1;
  if (i < 0) return true;
  const ch = text[i];
  return ch === "." || ch === "!" || ch === "?" || ch === "…";
}

function tokenizeTextWithUnderscoreBlanks(text: string, correctText: string) {
  const tokens: Token[] = [];
  const blankMeta: Record<string, { correctLetter: string; sentenceStart: boolean }> = {};
  let blankSeq = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "_") {
      blankSeq += 1;
      const id = `b${blankSeq}`;
      const correctLetter = (correctText[i] ?? "").toLocaleLowerCase("ru-RU");
      const sentenceStart = isSentenceStartBlank(text, i);
      blankMeta[id] = { correctLetter, sentenceStart };
      tokens.push({ kind: "blank", id, correctLetter });
      continue;
    }
    tokens.push({ kind: "text", value: ch });
  }

  return { tokens, blankMeta };
}

function buildInitialBlankState(
  blankMeta: Record<string, { correctLetter: string; sentenceStart: boolean }>,
) {
  const state: Record<string, BlankState> = {};
  for (const id of Object.keys(blankMeta)) {
    state[id] = { filledLetter: null, lockedCorrect: false, checkResult: null };
  }
  return state;
}

function isAllReadyForCheck(blanks: Record<string, BlankState>) {
  return Object.values(blanks).every((b) => b.lockedCorrect || b.filledLetter !== null);
}

/** Все пропуски заполнены и редактируемые ещё не проверены в текущем раунде. */
function needsValidation(blanks: Record<string, BlankState>) {
  if (!isAllReadyForCheck(blanks)) return false;
  const editable = Object.values(blanks).filter((b) => !b.lockedCorrect);
  if (editable.length === 0) return false;
  return editable.every((b) => b.checkResult === null);
}

/** Группы для переноса строк между словами, без разрыва внутри слова. */
function groupTokensForWrap(tokens: Token[]) {
  type WordGroup = { type: "word"; tokens: Token[] };
  type SepGroup = { type: "sep"; value: string };
  const groups: Array<WordGroup | SepGroup> = [];
  let wordBuf: Token[] = [];

  const flushWord = () => {
    if (wordBuf.length === 0) return;
    groups.push({ type: "word", tokens: wordBuf });
    wordBuf = [];
  };

  for (const token of tokens) {
    if (token.kind === "blank") {
      wordBuf.push(token);
      continue;
    }
    const hasLetter = /[А-Яа-яЁё]/.test(token.value);
    if (!hasLetter) {
      flushWord();
      groups.push({ type: "sep", value: token.value });
      continue;
    }
    if (token.value.length > 1) {
      flushWord();
      groups.push({ type: "word", tokens: [token] });
      continue;
    }
    wordBuf.push(token);
  }
  flushWord();
  return groups;
}

function TaskBody({
  task,
  taskModel,
  onCorrect,
  onIncorrect,
  onSolved,
  disabled,
}: {
  task: { id: number; letters: string[]; heading?: string };
  taskModel: ReturnType<typeof tokenizeTextWithUnderscoreBlanks>;
  onCorrect: () => void;
  onIncorrect: () => void;
  onSolved: () => void;
  disabled: boolean;
}) {
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [blanks, setBlanks] = useState<Record<string, BlankState>>(() =>
    buildInitialBlankState(taskModel.blankMeta),
  );
  const [attemptCount, setAttemptCount] = useState(0);
  const [phase, setPhase] = useState<"filling" | "review">("filling");
  const [isValidating, setIsValidating] = useState(false);
  const firstOutcomeRef = useRef<Record<string, "correct" | "incorrect">>({});
  const solvedRef = useRef(false);
  const clearIncorrectTimerRef = useRef<number | null>(null);

  const readyToValidate = useMemo(() => needsValidation(blanks), [blanks]);

  useEffect(() => {
    return () => {
      if (clearIncorrectTimerRef.current !== null) {
        window.clearTimeout(clearIncorrectTimerRef.current);
      }
    };
  }, []);

  function registerFirst(blankId: string, isCorrect: boolean) {
    if (firstOutcomeRef.current[blankId]) return;
    firstOutcomeRef.current[blankId] = isCorrect ? "correct" : "incorrect";
    if (isCorrect) onCorrect();
    else onIncorrect();
  }

  const validateAll = useCallback(() => {
    if (isValidating || disabled) return;
    if (!needsValidation(blanks)) return;

    setIsValidating(true);
    const nextAttempt = attemptCount + 1;

    let allCorrect = true;
    const nextBlanks: Record<string, BlankState> = { ...blanks };

    for (const [blankId, meta] of Object.entries(taskModel.blankMeta)) {
      const current = nextBlanks[blankId];
      if (!current || current.lockedCorrect) continue;

      const isCorrect =
        (current.filledLetter ?? "").toLocaleLowerCase("ru-RU") === meta.correctLetter;
      if (!isCorrect) allCorrect = false;

      registerFirst(blankId, isCorrect);

      nextBlanks[blankId] = {
        filledLetter: current.filledLetter,
        lockedCorrect: isCorrect,
        checkResult: isCorrect ? "correct" : "incorrect",
      };
    }

    setBlanks(nextBlanks);
    setAttemptCount(nextAttempt);
    setPhase("review");

    if (allCorrect) {
      if (!solvedRef.current) {
        solvedRef.current = true;
        window.setTimeout(() => {
          setIsValidating(false);
          onSolved();
        }, 900);
      }
      return;
    }

    if (nextAttempt === 1) {
      clearIncorrectTimerRef.current = window.setTimeout(() => {
        setBlanks((prev) => {
          const cleared: Record<string, BlankState> = { ...prev };
          for (const [blankId, state] of Object.entries(cleared)) {
            if (state.lockedCorrect) continue;
            cleared[blankId] = {
              filledLetter: null,
              lockedCorrect: false,
              checkResult: null,
            };
          }
          return cleared;
        });
        setPhase("filling");
        setIsValidating(false);
        clearIncorrectTimerRef.current = null;
      }, 7000);
      return;
    }

    window.setTimeout(() => {
      setIsValidating(false);
      setPhase("filling");
    }, 400);
  }, [
    attemptCount,
    blanks,
    disabled,
    isValidating,
    onCorrect,
    onIncorrect,
    onSolved,
    taskModel.blankMeta,
  ]);

  useEffect(() => {
    if (phase !== "filling" || isValidating || disabled) return;
    if (!readyToValidate) return;
    validateAll();
  }, [phase, readyToValidate, isValidating, disabled, validateAll]);

  function handleBlankClick(blankId: string) {
    if (disabled || isValidating) return;
    if (!selectedLetter) return;

    const current = blanks[blankId];
    if (!current || current.lockedCorrect) return;

    const meta = taskModel.blankMeta[blankId];
    if (!meta) return;

    const filledLetter = meta.sentenceStart
      ? selectedLetter.toLocaleUpperCase("ru-RU")
      : selectedLetter;

    setBlanks((prev) => ({
      ...prev,
      [blankId]: {
        ...prev[blankId],
        filledLetter,
        checkResult: null,
      },
    }));
    setPhase("filling");
  }

  const TEXT_SIZE = "text-[22px]";
  const tokenGroups = useMemo(() => groupTokensForWrap(taskModel.tokens), [taskModel.tokens]);

  const renderBlank = (token: BlankToken, key: string) => {
    const state = blanks[token.id];
    const isLockedCorrect = Boolean(state?.lockedCorrect);
    const checkResult = state?.checkResult;
    const hasFilledLetter = Boolean(state?.filledLetter);
    const isIncorrectLocked =
      checkResult === "incorrect" && isValidating && attemptCount === 1;

    const className = [
      "box-border inline-flex shrink-0 select-none items-center justify-center align-baseline",
      "h-[1.35em] min-w-[1.05em] w-[1.05em] border-2 text-inherit font-bold leading-none transition-colors duration-200",
      "rounded-[4px]",
      isLockedCorrect || isIncorrectLocked ? "cursor-default" : "cursor-pointer",
      checkResult === "correct" || isLockedCorrect ? "!border-green-500 bg-green-100" : "",
      checkResult === "incorrect" ? "!border-red-500 bg-red-50" : "",
      !checkResult
        ? hasFilledLetter
          ? "!border-gray-300 bg-white hover:!border-indigo-400"
          : "!border-sky-200 bg-sky-100 hover:!border-sky-300"
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        key={key}
        type="button"
        onClick={() => {
          if (isLockedCorrect || isIncorrectLocked) return;
          handleBlankClick(token.id);
        }}
        disabled={isLockedCorrect || isIncorrectLocked || disabled || isValidating}
        className={className}
        aria-label="Пропуск"
      >
        {hasFilledLetter ? (
          state.filledLetter
        ) : (
          <span
            className="flex w-full items-center justify-between px-[1px] leading-none"
            aria-hidden
          >
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="rounded-xl bg-white p-6 shadow md:p-10">
      <div className="mb-6 flex flex-nowrap justify-center gap-4 overflow-x-auto pb-1">
        {task.letters.map((letter) => {
          const isSelected = selectedLetter === letter;
          return (
            <button
              key={letter}
              type="button"
              onClick={() => {
                if (disabled || isValidating) return;
                setSelectedLetter((prev) => (prev === letter ? null : letter));
              }}
              disabled={disabled || isValidating}
              className={[
                "shrink-0 min-w-[72px] rounded-xl border-2 px-5 py-3.5 text-2xl font-bold transition-colors duration-200",
                isSelected
                  ? "border-green-500 bg-green-50"
                  : "border-gray-300 hover:border-indigo-400",
                disabled ? "opacity-60 cursor-default" : "",
              ].join(" ")}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-200 bg-gray-50 p-6">
        {task.heading ? (
          <h3 className="mb-5 text-center text-2xl font-bold tracking-wide text-slate-800">
            {task.heading}
          </h3>
        ) : null}
        <div
          className={`text-left font-medium leading-relaxed text-slate-800 ${TEXT_SIZE}`}
        >
          {tokenGroups.map((group, gi) => {
            if (group.type === "sep") {
              return <span key={`sep-${gi}`}>{group.value}</span>;
            }
            return (
              <span
                key={`word-${gi}`}
                className="inline-block whitespace-nowrap align-baseline"
              >
                {group.tokens.map((token, ti) =>
                  token.kind === "text" ? (
                    <span key={`${gi}-t-${ti}`}>{token.value}</span>
                  ) : (
                    renderBlank(token, `${gi}-b-${token.id}`)
                  ),
                )}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Test21Main({ config, onComplete }: TestComponentProps) {
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);

  const currentTask = tasks[currentTaskIndex];

  const taskModel = useMemo(() => {
    if (!currentTask) return null;
    return tokenizeTextWithUnderscoreBlanks(currentTask.text, currentTask.correctText);
  }, [currentTask]);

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
    setReadyToProceed(false);
  }, [currentTaskIndex]);

  function finishTest() {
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
  }

  if (!currentTask || !taskModel) return null;

  const isLastTask = currentTaskIndex >= tasks.length - 1;
  const handleNextTask = () => {
    if (!readyToProceed) return;
    if (isLastTask) return;
    setReadyToProceed(false);
    setCurrentTaskIndex((i) => Math.min(tasks.length - 1, i + 1));
  };

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      {/* Header (UI aligned with test-02-main, logic preserved) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={currentTaskIndex}
            onChange={(e) => {
              setCurrentTaskIndex(Number(e.target.value));
              setReadyToProceed(false);
            }}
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

      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
          Вставьте пропущенные буквы
        </div>
      </div>

      <TaskBody
        key={currentTaskIndex}
        task={currentTask}
        taskModel={taskModel}
        onCorrect={() => setCorrectCount((c) => c + 1)}
        onIncorrect={() => setIncorrectCount((c) => c + 1)}
        onSolved={() => setReadyToProceed(true)}
        disabled={readyToProceed}
      />

      {readyToProceed && !isLastTask ? (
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
      ) : null}

      {readyToProceed && isLastTask ? (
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
      ) : null}
    </div>
  );
}

