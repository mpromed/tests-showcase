"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
} from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import {
  INSTRUCTION,
  buildBankItems,
  validatePhrasePlacements,
  normalizeWord,
  shuffle,
  tasks,
  type BankItem,
  type Phrase,
  type Task,
} from "./tasks-data";

type SlotStatus = "pending" | "correct" | "incorrect";

type Placed = {
  bankId: string;
  word: string;
  phraseIndex: number;
  slotIndex: number;
  status: SlotStatus;
};

type ConnectorLine = { x1: number; y1: number; x2: number; y2: number };

const ERROR_FLASH_MS = 1000;
const DRAG_MIME = "application/x-test-84-word";

type DragPayload =
  | { type: "bank"; bankId: string; word: string }
  | { type: "slot"; bankId: string; word: string; phraseIndex: number; slotIndex: number };

function parseDragPayload(event: DragEvent): DragPayload | null {
  const raw = event.dataTransfer.getData(DRAG_MIME);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DragPayload;
  } catch {
    return null;
  }
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function displayWord(word: string) {
  return normalizeWord(word);
}

function PhraseCard({
  phrase,
  phraseIndex,
  placed,
  selectedBankId,
  dragPayload,
  isChecking,
  readyToProceed,
  onPlaceSlot,
  onRemoveSlot,
  onDropOnSlot,
  onSlotDragStart,
  onDragEnd,
}: {
  phrase: Phrase;
  phraseIndex: number;
  placed: Placed[];
  selectedBankId: string | null;
  dragPayload: DragPayload | null;
  isChecking: boolean;
  readyToProceed: boolean;
  onPlaceSlot: (phraseIndex: number, slotIndex: number) => void;
  onRemoveSlot: (phraseIndex: number, slotIndex: number) => void;
  onDropOnSlot: (phraseIndex: number, slotIndex: number, event: DragEvent<HTMLDivElement>) => void;
  onSlotDragStart: (
    phraseIndex: number,
    slotIndex: number,
    bankId: string,
    word: string,
    event: DragEvent<HTMLDivElement>,
  ) => void;
  onDragEnd: () => void;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });

  const slotCount = phrase.secondWords.length;

  const updateLines = useCallback(() => {
    const container = innerRef.current;
    const leftEl = leftRef.current;
    if (!container || !leftEl) {
      setLines([]);
      return;
    }

    const cr = container.getBoundingClientRect();
    const lr = leftEl.getBoundingClientRect();
    setSvgSize({ w: container.clientWidth, h: container.clientHeight });

    const x1 = lr.right - cr.left;
    const y1 = lr.top + lr.height / 2 - cr.top;
    const next: ConnectorLine[] = [];

    for (let si = 0; si < slotCount; si += 1) {
      const slotEl = slotRefs.current[si];
      if (!slotEl) continue;
      const sr = slotEl.getBoundingClientRect();
      next.push({
        x1,
        y1,
        x2: sr.left - cr.left,
        y2: sr.top + sr.height / 2 - cr.top,
      });
    }

    setLines(next);
  }, [slotCount]);

  useLayoutEffect(() => {
    updateLines();
  }, [updateLines, placed, phraseIndex]);

  useEffect(() => {
    updateLines();
    const container = innerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => updateLines());
    ro.observe(container);
    if (leftRef.current) ro.observe(leftRef.current);
    for (const slotEl of slotRefs.current) {
      if (slotEl) ro.observe(slotEl);
    }
    return () => ro.disconnect();
  }, [updateLines, placed]);

  const slotStyle = (slot: Placed | null, canPlace: boolean, isDragSource: boolean): CSSProperties => {
    const base: CSSProperties = {
      minHeight: 36,
      borderRadius: 10,
      border: canPlace ? "2px solid #00CED1" : "2px solid #D1D5DB",
      background: "#F8F9FA",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "6px 10px",
      cursor: isChecking || readyToProceed ? "default" : slot ? "grab" : "pointer",
      fontWeight: 500,
      fontSize: 14,
      color: "#0f172a",
      userSelect: "none",
      transition: "all 0.15s ease",
      lineHeight: 1.2,
      textAlign: "center",
      position: "relative",
      zIndex: 2,
      minWidth: 0,
      boxSizing: "border-box",
      opacity: isDragSource ? 0.55 : 1,
    };

    if (slot?.status === "correct") {
      return {
        ...base,
        border: "2px solid #10b981",
        background: "#BDFBDE",
        cursor: "default",
        pointerEvents: "none",
      };
    }
    if (slot?.status === "incorrect") {
      return { ...base, border: "2px solid #ef4444", background: "#FFD6D6" };
    }
    return base;
  };

  const leftWordStyle: CSSProperties = {
    borderRadius: 12,
    border: "1px solid #c7d2fe",
    background: "#e0f2fe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "6px 8px",
    fontWeight: 600,
    fontSize: 13,
    lineHeight: 1.2,
    color: "#0f172a",
    textAlign: "center",
    textTransform: "uppercase",
    overflow: "hidden",
    position: "relative",
    zIndex: 2,
    minWidth: 0,
    boxSizing: "border-box",
    width: "100%",
  };

  const rowPlaced = placed.filter((p) => p.phraseIndex === phraseIndex);
  const anyIncorrect = rowPlaced.some((p) => p.status === "incorrect");
  const allCorrect =
    slotCount > 0 &&
    Array.from({ length: slotCount }, (_, si) =>
      rowPlaced.find((p) => p.slotIndex === si && p.status === "correct"),
    ).every(Boolean);

  const cardBorder = anyIncorrect ? "#ef4444" : allCorrect ? "#10b981" : "#e5e7eb";
  const cardBg = anyIncorrect ? "#fef2f2" : allCorrect ? "#ecfdf5" : "#ffffff";

  return (
    <div
      style={{
        borderRadius: 14,
        border: `1px solid ${cardBorder}`,
        background: cardBg,
        padding: "8px 10px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
        minWidth: 0,
        alignSelf: "start",
        width: "100%",
      }}
    >
      <div ref={innerRef} style={{ position: "relative", minWidth: 0 }}>
        {svgSize.w > 0 && svgSize.h > 0 ? (
          <svg
            width={svgSize.w}
            height={svgSize.h}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              pointerEvents: "none",
              zIndex: 1,
              overflow: "visible",
            }}
            aria-hidden
          >
            {lines.map((line, i) => (
              <line
                key={i}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke="#94a3b8"
                strokeWidth={1.5}
              />
            ))}
          </svg>
        ) : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(72px, 0.9fr) minmax(0, 1.4fr)",
            columnGap: 12,
            rowGap: 6,
            alignItems: "center",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div
            ref={(el) => {
              leftRef.current = el;
              if (el) requestAnimationFrame(() => updateLines());
            }}
            style={{ gridColumn: 1, gridRow: `1 / span ${slotCount}`, alignSelf: "center", ...leftWordStyle }}
          >
            {phrase.firstWord}
          </div>

          {Array.from({ length: slotCount }, (_, si) => {
            const slot = rowPlaced.find((p) => p.slotIndex === si) ?? null;
            const isDragging = dragPayload !== null;
            const canPlace =
              (selectedBankId !== null || isDragging) &&
              (!slot || (slot.status !== "correct" && slot.status !== "incorrect"));
            const isDragSource =
              dragPayload?.type === "slot" &&
              dragPayload.phraseIndex === phraseIndex &&
              dragPayload.slotIndex === si;
            const slotDraggable = Boolean(slot) && slot?.status !== "correct" && !isChecking && !readyToProceed;

            return (
              <div
                key={si}
                ref={(el) => {
                  slotRefs.current[si] = el;
                  if (el) requestAnimationFrame(() => updateLines());
                }}
                draggable={slotDraggable}
                onDragStart={(event) => {
                  if (!slot) return;
                  onSlotDragStart(phraseIndex, si, slot.bankId, slot.word, event);
                }}
                onDragEnd={onDragEnd}
                onDragOver={(event) => {
                  if (isDragging && canPlace) event.preventDefault();
                }}
                onDrop={(event) => onDropOnSlot(phraseIndex, si, event)}
                onClick={() => {
                  if (slot?.status === "correct") return;
                  if (selectedBankId) onPlaceSlot(phraseIndex, si);
                  else if (slot) onRemoveSlot(phraseIndex, si);
                }}
                onKeyDown={(e) => {
                  if (slot?.status === "correct") return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (selectedBankId) onPlaceSlot(phraseIndex, si);
                    else if (slot) onRemoveSlot(phraseIndex, si);
                  }
                }}
                role="button"
                tabIndex={slot?.status === "correct" ? -1 : 0}
                aria-disabled={slot?.status === "correct" ? true : undefined}
                style={{
                  gridColumn: 2,
                  gridRow: si + 1,
                  ...slotStyle(slot, canPlace, isDragSource),
                }}
              >
                {slot ? displayWord(slot.word) : "…"}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Test84Main({ config, onComplete }: TestComponentProps) {
  const [taskIndex, setTaskIndex] = useState(0);
  const [bankItems, setBankItems] = useState<BankItem[]>([]);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);

  const startedAtIsoRef = useRef("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);
  const taskHadErrorRef = useRef(false);

  const task = tasks[taskIndex];
  const isLastTask = taskIndex >= tasks.length - 1;
  const controlsDisabled = isChecking || readyToProceed;

  const resetTaskState = useCallback((forTask: Task) => {
    setBankItems(shuffle(buildBankItems(forTask)));
    setPlaced([]);
    setSelectedBankId(null);
    setIsChecking(false);
    setReadyToProceed(false);
    setFeedback(null);
    setDragPayload(null);
    taskHadErrorRef.current = false;
  }, []);

  useEffect(() => {
    if (task) resetTaskState(task);
  }, [task, resetTaskState]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const usedBankIds = useMemo(() => new Set(placed.map((p) => p.bankId)), [placed]);

  const availableBankItems = useMemo(
    () => bankItems.filter((item) => !usedBankIds.has(item.id)),
    [bankItems, usedBankIds],
  );

  const validateAll = useCallback(() => {
    if (!task || isChecking || readyToProceed) return;

    setIsChecking(true);
    setSelectedBankId(null);
    setDragPayload(null);

    const phraseValidationCache = new Map<number, Map<number, boolean>>();

    task.phrases.forEach((phrase, pi) => {
      const phrasePlacements = placed
        .filter((x) => x.phraseIndex === pi)
        .map((x) => ({ slotIndex: x.slotIndex, word: x.word }));
      phraseValidationCache.set(pi, validatePhrasePlacements(phrase, phrasePlacements));
    });

    const checked = placed.map((p) => {
      const isCorrect = phraseValidationCache.get(p.phraseIndex)?.get(p.slotIndex) ?? false;
      return { ...p, status: isCorrect ? ("correct" as const) : ("incorrect" as const) };
    });

    const hadError = checked.some((p) => p.status === "incorrect");

    if (hadError) {
      taskHadErrorRef.current = true;
      setPlaced(checked);
      window.setTimeout(() => {
        setPlaced(checked.filter((p) => p.status === "correct"));
        setIsChecking(false);
      }, ERROR_FLASH_MS);
      return;
    }

    setPlaced(checked);
    setFeedback("correct");
    window.setTimeout(() => setFeedback(null), 900);
    window.setTimeout(() => {
      if (taskHadErrorRef.current) setIncorrectCount((c) => c + 1);
      else setCorrectCount((c) => c + 1);
      setIsChecking(false);
      setReadyToProceed(true);
    }, 400);
  }, [task, isChecking, readyToProceed, placed]);

  useEffect(() => {
    if (!task || isChecking || readyToProceed) return;

    const allSlotsHaveWord = task.phrases.every((phrase, pi) =>
      phrase.secondWords.every((_, si) => {
        const slot = placed.find((p) => p.phraseIndex === pi && p.slotIndex === si);
        return Boolean(slot && (slot.status === "pending" || slot.status === "correct"));
      }),
    );

    if (!allSlotsHaveWord) return;
    if (!placed.some((p) => p.status === "pending")) return;
    validateAll();
  }, [placed, task, isChecking, readyToProceed, validateAll]);

  const placeWordInSlot = useCallback(
    (
      phraseIndex: number,
      slotIndex: number,
      bankId: string,
      word: string,
      fromSlot?: { phraseIndex: number; slotIndex: number },
    ) => {
      if (controlsDisabled) return;

      const existing = placed.find((p) => p.phraseIndex === phraseIndex && p.slotIndex === slotIndex);
      if (existing?.status === "correct") return;

      const bankItem = bankItems.find((item) => item.id === bankId);
      if (!bankItem) return;
      if (!fromSlot && usedBankIds.has(bankId)) return;

      setPlaced((prev) => {
        let next = prev.filter((p) => !(p.phraseIndex === phraseIndex && p.slotIndex === slotIndex));
        if (fromSlot) {
          next = next.filter(
            (p) => !(p.phraseIndex === fromSlot.phraseIndex && p.slotIndex === fromSlot.slotIndex),
          );
        }
        return [
          ...next,
          {
            bankId,
            word,
            phraseIndex,
            slotIndex,
            status: "pending" as const,
          },
        ];
      });
      setSelectedBankId(null);
    },
    [controlsDisabled, placed, bankItems, usedBankIds],
  );

  const placeIntoSlot = (phraseIndex: number, slotIndex: number) => {
    if (!selectedBankId) return;
    const bankItem = bankItems.find((item) => item.id === selectedBankId);
    if (!bankItem) return;
    placeWordInSlot(phraseIndex, slotIndex, bankItem.id, bankItem.word);
  };

  const removeFromSlot = (phraseIndex: number, slotIndex: number) => {
    if (controlsDisabled) return;
    const current = placed.find((p) => p.phraseIndex === phraseIndex && p.slotIndex === slotIndex);
    if (!current || current.status === "correct") return;
    setPlaced((prev) => prev.filter((p) => !(p.phraseIndex === phraseIndex && p.slotIndex === slotIndex)));
  };

  const handleBankDragStart = (bankId: string, word: string, event: DragEvent<HTMLButtonElement>) => {
    if (controlsDisabled) {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { type: "bank", bankId, word };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setDragPayload(payload);
    setSelectedBankId(null);
  };

  const handleSlotDragStart = (
    phraseIndex: number,
    slotIndex: number,
    bankId: string,
    word: string,
    event: DragEvent<HTMLDivElement>,
  ) => {
    if (controlsDisabled) return;
    const current = placed.find((p) => p.phraseIndex === phraseIndex && p.slotIndex === slotIndex);
    if (!current || current.status === "correct") {
      event.preventDefault();
      return;
    }
    const payload: DragPayload = { type: "slot", bankId, word, phraseIndex, slotIndex };
    event.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
    setDragPayload(payload);
    setSelectedBankId(null);
  };

  const handleDragEnd = () => {
    setDragPayload(null);
  };

  const handleDropOnSlot = (phraseIndex: number, slotIndex: number, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragPayload(null);
    if (controlsDisabled) return;

    const existing = placed.find((p) => p.phraseIndex === phraseIndex && p.slotIndex === slotIndex);
    if (existing?.status === "correct") return;

    const payload = parseDragPayload(event);
    if (!payload) return;

    if (payload.type === "bank") {
      placeWordInSlot(phraseIndex, slotIndex, payload.bankId, payload.word);
      return;
    }

    if (payload.phraseIndex === phraseIndex && payload.slotIndex === slotIndex) return;
    placeWordInSlot(phraseIndex, slotIndex, payload.bankId, payload.word, {
      phraseIndex: payload.phraseIndex,
      slotIndex: payload.slotIndex,
    });
  };

  const handleDropOnBank = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragPayload(null);
    if (controlsDisabled) return;

    const payload = parseDragPayload(event);
    if (payload?.type === "slot") {
      removeFromSlot(payload.phraseIndex, payload.slotIndex);
    }
  };

  const isDragging = dragPayload !== null;
  const bankDropActive = dragPayload?.type === "slot";

  const handleTaskSelect = (idx: number) => {
    setTaskIndex(Math.max(0, Math.min(tasks.length - 1, Math.trunc(idx))));
  };

  const handleNextTask = () => {
    if (!readyToProceed || isLastTask) return;
    setReadyToProceed(false);
    setTaskIndex((i) => i + 1);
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

  return (
    <div className="box-border flex h-dvh min-h-0 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-2 py-2 sm:px-4 sm:py-3">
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
              disabled={controlsDisabled}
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
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-8 sm:py-2.5 sm:text-base"
              disabled={isChecking}
            >
              Завершить тест
            </button>
          </div>
        </div>

        <div className="mb-2 shrink-0 text-center sm:mb-3">
          <div className="text-[clamp(0.95rem,2.4vw,1.5rem)] font-medium leading-tight text-slate-900">
            {INSTRUCTION}
          </div>
        </div>

        <div
          className="mb-2 shrink-0 rounded-2xl bg-white p-2 shadow sm:mb-3 sm:p-3"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            justifyContent: "center",
            border: bankDropActive ? "2px solid #00CED1" : "2px solid #e5e7eb",
            background: bankDropActive ? "#e6fffe" : "#ffffff",
          }}
          onDragOver={(event) => {
            if (bankDropActive) event.preventDefault();
          }}
          onDrop={handleDropOnBank}
        >
          {availableBankItems.map((item) => {
            const active = selectedBankId === item.id;
            const isDragSource = dragPayload?.type === "bank" && dragPayload.bankId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                draggable={!controlsDisabled}
                onDragStart={(event) => handleBankDragStart(item.id, item.word, event)}
                onDragEnd={handleDragEnd}
                onClick={() => setSelectedBankId((prev) => (prev === item.id ? null : item.id))}
                disabled={controlsDisabled}
                style={{
                  minWidth: 68,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: active || (isDragging && dragPayload?.type === "bank" && dragPayload.bankId === item.id)
                    ? "2px solid #00CED1"
                    : "2px solid #D1D5DB",
                  background: active ? "#e6fffe" : "#F8F9FA",
                  fontWeight: 500,
                  fontSize: 14,
                  cursor: controlsDisabled ? "not-allowed" : "grab",
                  opacity: controlsDisabled ? 0.6 : isDragSource ? 0.55 : 1,
                  transition: "all 0.15s ease",
                }}
              >
                {displayWord(item.word)}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid shrink-0 grid-cols-2 items-start gap-2 sm:gap-2.5">
            {task.phrases.map((phrase, phraseIndex) => (
              <PhraseCard
                key={`${task.id}-${phraseIndex}`}
                phrase={phrase}
                phraseIndex={phraseIndex}
                placed={placed}
                selectedBankId={selectedBankId}
                dragPayload={dragPayload}
                isChecking={isChecking}
                readyToProceed={readyToProceed}
                onPlaceSlot={placeIntoSlot}
                onRemoveSlot={removeFromSlot}
                onDropOnSlot={handleDropOnSlot}
                onSlotDragStart={handleSlotDragStart}
                onDragEnd={handleDragEnd}
              />
            ))}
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

      {feedback ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      ) : null}
    </div>
  );
}
