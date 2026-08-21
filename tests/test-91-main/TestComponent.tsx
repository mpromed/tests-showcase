"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  GRID_SIZES,
  INSTRUCTION,
  SWAP_MS,
  TASKS,
  isSolved,
  shuffleTiles,
  tileBackgroundStyle,
  type GameMode,
  type GridSize,
} from "./tasks-data";

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Test91Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [mode, setMode] = useState<GameMode>("with_sample");
  const [gridSize, setGridSize] = useState<GridSize>(3);
  const [order, setOrder] = useState<number[]>(() => shuffleTiles(3 * 3));
  const [selected, setSelected] = useState<number | null>(null);
  const [isSwapping, setIsSwapping] = useState(false);
  const [animateMove, setAnimateMove] = useState(false);
  const [moves, setMoves] = useState(0);
  const [puzzleMs, setPuzzleMs] = useState(0);
  const [won, setWon] = useState(false);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [imgBroken, setImgBroken] = useState(false);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const scoredTaskRef = useRef(false);
  const swapTimerRef = useRef<number | null>(null);
  const puzzleStartRef = useRef(Date.now());

  const task = TASKS[taskIndex];
  const isLastTask = taskIndex >= TASKS.length - 1;
  const tileCount = gridSize * gridSize;

  const imageUrl = useMemo(() => {
    if (!task) return "/placeholder.svg";
    if (imgBroken) return "/placeholder.svg";
    return `/tests/${config.id}/media/images/${task.image}`;
  }, [task, config.id, imgBroken]);

  const clearSwapTimer = useCallback(() => {
    if (swapTimerRef.current) {
      window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
  }, []);

  const startNewPuzzle = useCallback(
    (size: GridSize = gridSize) => {
      clearSwapTimer();
      setOrder(shuffleTiles(size * size));
      setSelected(null);
      setIsSwapping(false);
      setAnimateMove(false);
      setMoves(0);
      setPuzzleMs(0);
      setWon(false);
      setReadyToProceed(false);
      setShowSampleModal(false);
      puzzleStartRef.current = Date.now();
    },
    [gridSize, clearSwapTimer],
  );

  useEffect(() => {
    scoredTaskRef.current = false;
  }, [taskIndex]);

  useEffect(() => {
    setImgBroken(false);
    startNewPuzzle(gridSize);
    // Перезапуск при смене задания / сетки / режима
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskIndex, gridSize, mode]);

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
    if (won || readyToProceed) return;
    const t = window.setInterval(() => {
      setPuzzleMs(Date.now() - puzzleStartRef.current);
    }, 200);
    return () => window.clearInterval(t);
  }, [won, readyToProceed, taskIndex, gridSize, mode]);

  useEffect(() => () => clearSwapTimer(), [clearSwapTimer]);

  useEffect(() => {
    if (!showSampleModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSampleModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSampleModal]);

  const handleWin = useCallback(() => {
    setWon(true);
    setSelected(null);
    if (!scoredTaskRef.current) {
      scoredTaskRef.current = true;
      setCorrectCount((c) => c + 1);
    }
    setReadyToProceed(true);
  }, []);

  const handleTileClick = (slotIndex: number) => {
    if (won || isSwapping || showSampleModal || readyToProceed) return;

    if (selected === null) {
      setSelected(slotIndex);
      return;
    }

    if (selected === slotIndex) {
      setSelected(null);
      return;
    }

    const from = selected;
    const to = slotIndex;
    const next = [...order];
    [next[from], next[to]] = [next[to], next[from]];

    setSelected(null);
    setIsSwapping(true);
    setAnimateMove(true);
    setOrder(next);
    setMoves((m) => m + 1);

    clearSwapTimer();
    swapTimerRef.current = window.setTimeout(() => {
      setIsSwapping(false);
      if (isSolved(next)) handleWin();
    }, SWAP_MS);
  };

  const handleModeChange = (next: GameMode) => {
    if (next === mode) return;
    setMode(next);
  };

  const handleGridSizeChange = (size: GridSize) => {
    setGridSize(size);
  };

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(TASKS.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed) return;
    setReadyToProceed(false);
    if (taskIndex < TASKS.length - 1) {
      setTaskIndex((i) => i + 1);
    }
  };

  const handleFinish = () => {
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

  const showInlineSample = mode === "with_sample";
  const interactionBlocked = won || isSwapping || showSampleModal || readyToProceed;

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
        {/* Шапка */}
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-3 sm:gap-3 sm:p-3">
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
              disabled={isSwapping}
            >
              {TASKS.map((t, idx) => (
                <option key={t.id} value={idx}>
                  Задание {t.id}
                </option>
              ))}
            </select>
            <div className="text-sm font-semibold sm:text-base">
              Задание {task.id} из {TASKS.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-sm font-semibold text-green-600 sm:text-base">✓ {correctCount}</span>
            <span className="text-sm font-semibold text-red-600 sm:text-base">✗ {incorrectCount}</span>
            <span className="font-mono text-sm sm:text-base">{formatTime(elapsedMs)}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        {/* Инструкция */}
        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(0.95rem,2.4vw,1.35rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        {/* Панель настроек */}
        <div className="mb-2 flex shrink-0 flex-wrap items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-2 py-2 shadow-sm sm:mb-3 sm:gap-3 sm:px-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => handleModeChange("with_sample")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold sm:text-sm ${
                mode === "with_sample" ? "bg-[#5540F0] text-white" : "text-slate-700 hover:bg-slate-200"
              }`}
            >
              С образцом
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("without_sample")}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold sm:text-sm ${
                mode === "without_sample" ? "bg-[#5540F0] text-white" : "text-slate-700 hover:bg-slate-200"
              }`}
            >
              Без образца
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 sm:text-sm">
            Сетка
            <select
              value={gridSize}
              onChange={(e) => handleGridSizeChange(Number(e.target.value) as GridSize)}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:text-sm"
              aria-label="Размер сетки"
            >
              {GRID_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}×{size}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => startNewPuzzle(gridSize)}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:px-4 sm:text-sm"
          >
            Новая игра
          </button>

          {mode === "without_sample" ? (
            <button
              type="button"
              onClick={() => setShowSampleModal(true)}
              disabled={won || readyToProceed}
              className="rounded-full border-0 bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-95 disabled:opacity-50 sm:px-4 sm:text-sm"
            >
              Показать образец
            </button>
          ) : null}
        </div>

        {/* Игровое поле */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col rounded-2xl border border-gray-200 bg-white p-2 shadow sm:p-3">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-center gap-3 text-xs font-semibold text-slate-600 sm:mb-3 sm:gap-4 sm:text-sm">
              <span>Ходы: {moves}</span>
              <span className="font-mono">Время: {formatTime(puzzleMs)}</span>
            </div>

            <div
              className={`flex min-h-0 flex-1 items-center justify-center gap-3 sm:gap-6 ${
                showInlineSample ? "flex-col md:flex-row" : ""
              }`}
            >
              {showInlineSample ? (
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <div className="text-xs font-semibold text-slate-600 sm:text-sm">Образец</div>
                  <img
                    src={imageUrl}
                    alt="Образец"
                    className="h-auto w-[min(220px,42vw)] max-h-[min(220px,28vh)] rounded-lg border border-slate-200 object-cover aspect-square md:w-[min(260px,28vw)] md:max-h-[min(260px,42vh)]"
                    onError={() => setImgBroken(true)}
                  />
                </div>
              ) : null}

              <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center">
                <div
                  className="relative aspect-square w-full max-h-full"
                  style={{
                    maxWidth: showInlineSample
                      ? "min(100%, min(52vh, 520px))"
                      : "min(100%, min(62vh, 560px))",
                    width: "min(100%, min(62vh, 560px))",
                  }}
                >
                  {/* Абсолютные плитки для анимации обмена */}
                  <div className="absolute inset-0 overflow-hidden rounded-md">
                    {Array.from({ length: tileCount }, (_, tileId) => {
                      const slotIndex = order.indexOf(tileId);
                      const row = Math.floor(slotIndex / gridSize);
                      const col = slotIndex % gridSize;
                      const isSelected = selected === slotIndex;
                      const bg = tileBackgroundStyle(tileId, gridSize, imageUrl);

                      return (
                        <div
                          key={tileId}
                          role="button"
                          tabIndex={interactionBlocked ? -1 : 0}
                          aria-label={`Кусочек ${tileId + 1}`}
                          aria-disabled={interactionBlocked}
                          onClick={() => handleTileClick(slotIndex)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleTileClick(slotIndex);
                            }
                          }}
                          className="absolute box-border border-0 p-0"
                          style={{
                            width: `${100 / gridSize}%`,
                            height: `${100 / gridSize}%`,
                            left: `${(col * 100) / gridSize}%`,
                            top: `${(row * 100) / gridSize}%`,
                            transition: animateMove
                              ? `left ${SWAP_MS}ms ease, top ${SWAP_MS}ms ease`
                              : "none",
                            ...bg,
                            backgroundColor: "transparent",
                            outline: isSelected ? "3px solid #5540F0" : "none",
                            outlineOffset: isSelected ? "-3px" : undefined,
                            boxShadow: isSelected
                              ? "0 0 0 2px rgba(85,64,240,0.45), 0 4px 12px rgba(85,64,240,0.35)"
                              : "none",
                            zIndex: isSelected ? 2 : 1,
                            cursor: interactionBlocked ? "default" : "pointer",
                            opacity: 1,
                            pointerEvents: interactionBlocked ? "none" : "auto",
                          }}
                        />
                      );
                    })}
                  </div>

                  {won ? (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-md bg-black/35 p-3 text-center">
                      <div className="rounded-2xl bg-white px-4 py-3 shadow-lg sm:px-6 sm:py-4">
                        <div className="text-lg font-bold text-emerald-600 sm:text-2xl">Отлично!</div>
                        <div className="mt-1 text-xs text-slate-600 sm:text-sm">
                          Картинка собрана · ходов: {moves}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        {readyToProceed ? (
          <div className="mt-2 flex shrink-0 justify-center sm:mt-3">
            <button
              type="button"
              onClick={isLastTask ? handleFinish : handleNextTask}
              className="rounded-full border-0 bg-emerald-500 px-6 py-2 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-lg"
            >
              {isLastTask ? "Завершить" : "Дальше >"}
            </button>
          </div>
        ) : null}
      </div>

      {/* Модальное окно образца */}
      {showSampleModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Образец"
          onClick={() => setShowSampleModal(false)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-md rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 text-center text-sm font-semibold text-slate-700 sm:text-base">
              Образец
            </div>
            <img
              src={imageUrl}
              alt="Образец"
              className="mx-auto aspect-square w-full max-w-[320px] rounded-lg object-cover"
              onError={() => setImgBroken(true)}
            />
            <button
              type="button"
              onClick={() => setShowSampleModal(false)}
              className="mt-4 w-full rounded-full bg-[#5540F0] px-4 py-2 text-sm font-semibold text-white hover:brightness-95"
            >
              Закрыть
            </button>
          </div>
        </div>
      ) : null}

      {/* Предзагрузка для onError на невидимом img при CSS background */}
      <img
        src={`/tests/${config.id}/media/images/${task.image}`}
        alt=""
        className="pointer-events-none absolute h-0 w-0 opacity-0"
        onError={() => setImgBroken(true)}
      />
    </div>
  );
}
