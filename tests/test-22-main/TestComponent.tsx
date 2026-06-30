"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import { levels } from "./tasks-data";

type PhraseUiState = {
  filledOptionId: string | null;
  lockedCorrect: boolean;
  checkResult: "correct" | "incorrect" | null;
};

type PrepositionOption = {
  id: string;
  label: string;
  phraseId: string;
};

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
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

function buildInitialPhraseState(phraseIds: string[]) {
  const state: Record<string, PhraseUiState> = {};
  for (const id of phraseIds) {
    state[id] = { filledOptionId: null, lockedCorrect: false, checkResult: null };
  }
  return state;
}

function buildPrepositionOptionsForTask(task: { phrases: { id: string; correctPreposition: string }[] }) {
  const options: PrepositionOption[] = task.phrases.map((p) => ({
    id: `opt-${p.id}`,
    label: p.correctPreposition,
    phraseId: p.id,
  }));
  return shuffle(options);
}

function needsValidation(
  phrases: { id: string }[],
  phraseState: Record<string, PhraseUiState>,
) {
  if (!phrases.every((p) => phraseState[p.id]?.lockedCorrect || phraseState[p.id]?.filledOptionId)) {
    return false;
  }
  const editable = phrases.filter((p) => !phraseState[p.id]?.lockedCorrect);
  if (editable.length === 0) return false;
  return editable.every((p) => phraseState[p.id]?.filledOptionId && phraseState[p.id]?.checkResult === null);
}

function TaskBody({
  categoryId,
  task,
  onTaskCompleted,
  onCorrectTask,
  onIncorrectTask,
  disabled,
}: {
  categoryId: string;
  task: { id: number; phrases: { id: string; before: string; after: string; correctPreposition: string }[] };
  onTaskCompleted: () => void;
  onCorrectTask: () => void;
  onIncorrectTask: () => void;
  disabled: boolean;
}) {
  const [phraseState, setPhraseState] = useState<Record<string, PhraseUiState>>(() =>
    buildInitialPhraseState(task.phrases.map((p) => p.id)),
  );
  const [prepositionOptions, setPrepositionOptions] = useState<PrepositionOption[]>(() =>
    buildPrepositionOptionsForTask(task),
  );
  const [selectedPrepositionOptionId, setSelectedPrepositionOptionId] = useState<string | null>(null);
  const [selectedBlankPhraseId, setSelectedBlankPhraseId] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [taskHadError, setTaskHadError] = useState(false);
  const taskHadErrorRef = useRef(false);
  taskHadErrorRef.current = taskHadError;
  const solvedRef = useRef(false);
  const clearIncorrectTimerRef = useRef<number | null>(null);

  const onCorrectTaskRef = useRef(onCorrectTask);
  const onIncorrectTaskRef = useRef(onIncorrectTask);
  const onTaskCompletedRef = useRef(onTaskCompleted);
  onCorrectTaskRef.current = onCorrectTask;
  onIncorrectTaskRef.current = onIncorrectTask;
  onTaskCompletedRef.current = onTaskCompleted;

  const optionById = useMemo(() => {
    const map = new Map<string, PrepositionOption>();
    for (const opt of prepositionOptions) map.set(opt.id, opt);
    return map;
  }, [prepositionOptions]);

  const selectedPrepositionOption = useMemo(() => {
    if (!selectedPrepositionOptionId) return null;
    return optionById.get(selectedPrepositionOptionId) ?? null;
  }, [optionById, selectedPrepositionOptionId]);

  const isAwaitingBlankClick = selectedPrepositionOption !== null;
  const isAwaitingPrepositionClick = selectedBlankPhraseId !== null;
  const readyToValidate = useMemo(
    () => needsValidation(task.phrases, phraseState),
    [task.phrases, phraseState],
  );

  useEffect(() => {
    return () => {
      if (clearIncorrectTimerRef.current !== null) {
        window.clearTimeout(clearIncorrectTimerRef.current);
      }
    };
  }, []);

  function resetSelections() {
    setSelectedPrepositionOptionId(null);
    setSelectedBlankPhraseId(null);
  }

  function isOptionInUse(optionId: string, exceptPhraseId?: string) {
    return task.phrases.some((p) => {
      if (exceptPhraseId && p.id === exceptPhraseId) return false;
      return phraseState[p.id]?.filledOptionId === optionId;
    });
  }

  function placeOption(phraseId: string, option: PrepositionOption) {
    if (disabled || isValidating) return;
    if (phraseState[phraseId]?.lockedCorrect) return;
    if (isOptionInUse(option.id, phraseId)) return;

    setPhraseState((prev) => ({
      ...prev,
      [phraseId]: {
        ...prev[phraseId],
        filledOptionId: option.id,
        checkResult: null,
      },
    }));
    resetSelections();
  }

  const validateAll = useCallback(() => {
    if (isValidating || disabled) return;
    if (!needsValidation(task.phrases, phraseState)) return;

    setIsValidating(true);

    let allCorrect = true;
    const nextState: Record<string, PhraseUiState> = { ...phraseState };

    for (const phrase of task.phrases) {
      const current = nextState[phrase.id];
      if (!current || current.lockedCorrect) continue;

      const option = current.filledOptionId ? optionById.get(current.filledOptionId) : null;
      const isCorrect = option?.phraseId === phrase.id;
      if (!isCorrect) allCorrect = false;

      nextState[phrase.id] = {
        filledOptionId: isCorrect ? current.filledOptionId : current.filledOptionId,
        lockedCorrect: isCorrect,
        checkResult: isCorrect ? "correct" : "incorrect",
      };
    }

    if (!allCorrect) setTaskHadError(true);
    setPhraseState(nextState);

    if (allCorrect) {
      if (!solvedRef.current) {
        solvedRef.current = true;
        window.setTimeout(() => {
          setIsValidating(false);
          if (taskHadErrorRef.current) onIncorrectTaskRef.current();
          else onCorrectTaskRef.current();
          onTaskCompletedRef.current();
        }, 900);
      }
      return;
    }

    clearIncorrectTimerRef.current = window.setTimeout(() => {
      setPhraseState((prev) => {
        const cleared: Record<string, PhraseUiState> = { ...prev };
        for (const phrase of task.phrases) {
          const state = cleared[phrase.id];
          if (!state || state.lockedCorrect) continue;
          cleared[phrase.id] = {
            filledOptionId: null,
            lockedCorrect: false,
            checkResult: null,
          };
        }
        return cleared;
      });
      setIsValidating(false);
      clearIncorrectTimerRef.current = null;
    }, 1000);
  }, [disabled, isValidating, optionById, phraseState, task.phrases]);

  useEffect(() => {
    if (isValidating || disabled) return;
    if (!readyToValidate) return;
    validateAll();
  }, [readyToValidate, isValidating, disabled, validateAll]);

  function handlePrepositionClick(optionId: string) {
    if (disabled || isValidating) return;
    const option = optionById.get(optionId);
    if (!option) return;
    if (isOptionInUse(optionId) && !selectedBlankPhraseId) return;

    if (selectedBlankPhraseId) {
      placeOption(selectedBlankPhraseId, option);
      return;
    }

    setSelectedPrepositionOptionId((prev) => (prev === optionId ? null : optionId));
    setSelectedBlankPhraseId(null);
  }

  function handleBlankClick(phraseId: string) {
    if (disabled || isValidating) return;
    if (phraseState[phraseId]?.lockedCorrect) return;

    if (selectedPrepositionOption) {
      placeOption(phraseId, selectedPrepositionOption);
      return;
    }

    setSelectedBlankPhraseId((prev) => (prev === phraseId ? null : phraseId));
    setSelectedPrepositionOptionId(null);
  }

  const highlightedBlanks = isAwaitingBlankClick;
  const highlightedPrepositions = isAwaitingPrepositionClick;

  return (
    <div className="rounded-xl bg-white px-6 py-4 shadow md:px-8 md:py-5">
      <div className="mb-4 flex flex-wrap justify-center gap-3">
        {prepositionOptions.map((opt) => {
          const isSelected = selectedPrepositionOptionId === opt.id;
          const isUsed = isOptionInUse(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handlePrepositionClick(opt.id)}
              disabled={isUsed || disabled || isValidating}
              className={[
                "min-w-[64px] rounded-xl border-2 px-4 py-3 text-xl font-bold transition-colors duration-200",
                isUsed || disabled || isValidating ? "cursor-not-allowed opacity-30" : "",
                isSelected ? "border-green-500 bg-green-50" : "",
                highlightedPrepositions && !isUsed && !isSelected
                  ? "border-green-500 bg-green-50"
                  : "",
                !isUsed && !isSelected && !highlightedPrepositions
                  ? "border-gray-300 hover:border-indigo-400"
                  : "",
              ].join(" ")}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {task.phrases.map((phrase) => {
          const state = phraseState[phrase.id];
          const isLockedCorrect = Boolean(state?.lockedCorrect);
          const checkResult = state?.checkResult;
          const filledOption = state?.filledOptionId ? optionById.get(state.filledOptionId) : null;
          const isBlankSelected = selectedBlankPhraseId === phrase.id;
          const isIncorrectLocked = checkResult === "incorrect" && isValidating;

          const phraseClassName = [
            "rounded-xl border-2 px-4 py-2.5 transition-colors duration-200",
            checkResult === "correct" || isLockedCorrect ? "border-green-500 bg-green-50" : "",
            checkResult === "incorrect" ? "border-red-500 bg-red-50" : "",
            !checkResult ? "border-gray-200 bg-white" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const blankClassName = [
            "inline-flex items-center justify-center rounded-lg border-2 p-0 font-bold transition-colors duration-200",
            isLockedCorrect || isIncorrectLocked ? "cursor-default" : "cursor-pointer",
            isBlankSelected ? "border-green-500 bg-green-50" : "",
            highlightedBlanks && !isLockedCorrect && !isBlankSelected && !isIncorrectLocked
              ? "border-green-500 bg-green-50"
              : "",
            !highlightedBlanks && !isBlankSelected && !isLockedCorrect && !isIncorrectLocked
              ? "border-gray-300 bg-white hover:border-indigo-400"
              : "",
            checkResult === "correct" || isLockedCorrect ? "!border-green-500 bg-green-100" : "",
            checkResult === "incorrect" ? "!border-red-500 bg-red-50" : "",
            "min-w-[30px]",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <div key={phrase.id} className={phraseClassName}>
              <div className="flex flex-wrap items-center gap-2 text-lg">
                <span>{phrase.before}</span>
                <button
                  type="button"
                  onClick={() => handleBlankClick(phrase.id)}
                  disabled={isLockedCorrect || isIncorrectLocked || disabled || isValidating}
                  className={blankClassName}
                  aria-label="Пропуск предлога"
                >
                  {filledOption?.label ?? "___"}
                </button>
                <span>{phrase.after}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Test22Main({ config, onComplete }: TestComponentProps) {
  const availableLevels = levels;
  const [currentLevel, setCurrentLevel] = useState<number>(availableLevels[0]?.level ?? 1);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [readyToProceed, setReadyToProceed] = useState(false);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);

  const currentLevelModel = useMemo(() => {
    return availableLevels.find((l) => l.level === currentLevel) || availableLevels[0] || null;
  }, [availableLevels, currentLevel]);

  const currentTask = currentLevelModel?.tasks[currentTaskIndex] || null;

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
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
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  }

  function handleLevelChange(newLevel: number) {
    setCurrentLevel(newLevel);
    setCurrentTaskIndex(0);
    setCorrectCount(0);
    setIncorrectCount(0);
    setReadyToProceed(false);
  }

  const isLastTask = currentTaskIndex >= (currentLevelModel?.tasks.length ?? 1) - 1;

  function handleTaskCompleted() {
    setReadyToProceed(true);
  }

  const handleNextTask = () => {
    if (!readyToProceed) return;
    if (isLastTask) return;
    setReadyToProceed(false);
    setCurrentTaskIndex((i) => Math.min((currentLevelModel?.tasks.length ?? 1) - 1, i + 1));
  };

  if (!currentLevelModel || !currentTask) return null;

  return (
    <div className="bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={currentLevel}
              onChange={(e) => handleLevelChange(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор уровня"
              disabled={readyToProceed}
            >
              {availableLevels.map((l) => (
                <option key={l.id} value={l.level}>
                  Уровень {l.level}
                </option>
              ))}
            </select>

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
              {currentLevelModel.tasks.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>

            <div className="text-lg font-semibold">
              Задание {currentTask.id} из {currentLevelModel.tasks.length}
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

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Вставьте предлоги
          </div>
        </div>

        <TaskBody
          key={`${currentLevel}-${currentTaskIndex}`}
          categoryId={String(currentLevel)}
          task={currentTask}
          onCorrectTask={() => setCorrectCount((c) => c + 1)}
          onIncorrectTask={() => setIncorrectCount((c) => c + 1)}
          onTaskCompleted={handleTaskCompleted}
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
    </div>
  );
}
