/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import { useTestDebugShortcuts } from "../shared/useTestDebugShortcuts";
import { useTestAutoRun } from "../shared/useTestAutoRun";
import { exerciseBlocks, type ExerciseBlock } from "./exercise-data";

type Outcome = "correct" | "incorrect";

type BankToken = { id: string; ending: string };

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

type ConnectorLine = { x1: number; y1: number; x2: number; y2: number };

function FanCard({
  fan,
  chosenEnding,
  status,
  isChecking,
  onClick,
}: {
  fan: { beginnings: string[]; correctEnding: string };
  chosenEnding: string | null;
  status: Outcome | null;
  isChecking: boolean;
  onClick: () => void;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const beginningRefs = useRef<(HTMLDivElement | null)[]>([]);
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });

  const isCorrect = status === "correct";
  const isIncorrect = status === "incorrect";
  const locked = isChecking || isCorrect;

  const updateLines = useCallback(() => {
    const container = innerRef.current;
    const slotEl = slotRef.current;
    if (!container || !slotEl) {
      setLines([]);
      return;
    }
    const cr = container.getBoundingClientRect();
    setSvgSize({ w: container.clientWidth, h: container.clientHeight });
    const sr = slotEl.getBoundingClientRect();
    const x2 = sr.left - cr.left;
    const y2 = sr.top + sr.height / 2 - cr.top;

    const next: ConnectorLine[] = [];
    fan.beginnings.forEach((_, bi) => {
      const begEl = beginningRefs.current[bi];
      if (!begEl) return;
      const br = begEl.getBoundingClientRect();
      next.push({
        x1: br.right - cr.left,
        y1: br.top + br.height / 2 - cr.top,
        x2,
        y2,
      });
    });
    setLines(next);
  }, [fan.beginnings]);

  useLayoutEffect(() => {
    updateLines();
  }, [updateLines, chosenEnding, status]);

  useEffect(() => {
    updateLines();
    const container = innerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => updateLines());
    ro.observe(container);
    for (const el of beginningRefs.current) {
      if (el) ro.observe(el);
    }
    const slotEl = slotRef.current;
    if (slotEl) ro.observe(slotEl);
    return () => ro.disconnect();
  }, [updateLines, fan.beginnings.length]);

  const cardShellStyle = (): CSSProperties => {
    const base: CSSProperties = {
      borderRadius: 16,
      padding: 20,
      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.07)",
      position: "relative",
      cursor: locked ? "default" : "pointer",
      userSelect: "none",
    };
    if (isIncorrect) {
      return { ...base, border: "1px solid #FF0000", background: "#FFEEEE" };
    }
    if (isCorrect) {
      return { ...base, border: "1px solid #10B981", background: "#ECFDF5" };
    }
    return { ...base, border: "1px solid #e5e7eb", background: "#ffffff" };
  };

  const beginningBoxStyle: CSSProperties = {
    borderRadius: 12,
    border: "1px solid #c7d2fe",
    background: "#e0f2fe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 10px",
    fontWeight: 400,
    fontSize: 14,
    lineHeight: 1.25,
    color: "#0f172a",
    textAlign: "center",
    textTransform: "uppercase",
    overflow: "hidden",
    position: "relative",
    zIndex: 2,
    minWidth: 0,
    boxSizing: "border-box",
    width: "100%",
    minHeight: 48,
  };

  const slotStyle = (): CSSProperties => {
    const base: CSSProperties = {
      minHeight: 48,
      borderRadius: 10,
      border: "1px solid #D1D5DB",
      background: "#F8F9FA",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "8px 12px",
      cursor: locked ? "default" : "pointer",
      fontWeight: 500,
      fontSize: 16,
      color: "#0f172a",
      userSelect: "none",
      transition: "all 0.15s ease",
      lineHeight: 1.2,
      textAlign: "center",
      position: "relative",
      zIndex: 2,
      minWidth: 0,
      boxSizing: "border-box",
      width: "100%",
    };
    if (isCorrect) {
      return {
        ...base,
        border: "1px solid #DBDBDB",
        background: "#BDFBDE",
        pointerEvents: "none",
      };
    }
    if (isIncorrect) {
      return { ...base, border: "1px solid #DBDBDB", background: "#FFD6D6" };
    }
    return base;
  };

  const rowCount = fan.beginnings.length;

  return (
    <div
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        if (!locked) onClick();
      }}
      style={cardShellStyle()}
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
            gridTemplateColumns: "1fr 1fr",
            columnGap: 16,
            rowGap: 10,
            alignItems: "center",
            position: "relative",
            zIndex: 2,
          }}
        >
          {fan.beginnings.map((b, bi) => (
            <div
              key={`${b}-${bi}`}
              ref={(el) => {
                beginningRefs.current[bi] = el;
                if (el) requestAnimationFrame(() => updateLines());
              }}
              style={{
                gridColumn: 1,
                gridRow: bi + 1,
                ...beginningBoxStyle,
              }}
            >
              {b}
            </div>
          ))}
          <div
            ref={(el) => {
              slotRef.current = el;
              if (el) requestAnimationFrame(() => updateLines());
            }}
            style={{
              gridColumn: 2,
              gridRow: `1 / span ${rowCount}`,
              alignSelf: "center",
              ...slotStyle(),
            }}
          >
            {chosenEnding ?? ""}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Test04Main({ config, onComplete }: TestComponentProps) {
  const [blockIndex, setBlockIndex] = useState(0);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Array<string | null>>([null, null, null]);
  const [statuses, setStatuses] = useState<Array<Outcome | null>>([null, null, null]);
  const [attempt, setAttempt] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | null>(null);
  // Prevent auto-check from firing during block switches (race between effects).
  const skipAutoCheckRef = useRef(false);
  const bankIdRef = useRef(0);

  const createToken = useCallback((ending: string): BankToken => {
    bankIdRef.current += 1;
    return { id: `bank-${bankIdRef.current}`, ending };
  }, []);

  const tokensFromEndings = useCallback(
    (endings: string[]) => shuffle(endings.map(createToken)),
    [createToken],
  );

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const correctCountRef = useRef(0);
  const incorrectCountRef = useRef(0);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef(0);
  const completedRef = useRef(false);

  // One fan/slot = one final outcome based on the FIRST evaluation.
  const firstOutcomeRef = useRef<Record<string, Outcome>>({});

  const block: ExerciseBlock = exerciseBlocks[blockIndex]!;
  const [bank, setBank] = useState<BankToken[]>(() => tokensFromEndings(block.allEndings));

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
    // reset per block
    skipAutoCheckRef.current = true;
    setSelectedTokenId(null);
    setPlaced([null, null, null]);
    setStatuses([null, null, null]);
    setAttempt(0);
    setIsChecking(false);
    setBank(tokensFromEndings(block.allEndings));
  }, [blockIndex, block.allEndings, tokensFromEndings]);

  const slotKey = (b: number, i: number) => `${b}:${i}`;

  const registerFirst = (key: string, isCorrect: boolean) => {
    if (firstOutcomeRef.current[key]) return;
    firstOutcomeRef.current[key] = isCorrect ? "correct" : "incorrect";
    if (isCorrect) {
      correctCountRef.current += 1;
      setCorrectCount(correctCountRef.current);
    } else {
      incorrectCountRef.current += 1;
      setIncorrectCount(incorrectCountRef.current);
    }
  };

  const canCheck = useMemo(() => placed.every((x) => !!x), [placed]);
  const isBlockComplete = useMemo(() => statuses.every((s) => s === "correct"), [statuses]);
  const prevIsCompleteRef = useRef(false);

  useEffect(() => {
    // reset transition tracker per block
    prevIsCompleteRef.current = false;
    setFeedback(null);
  }, [blockIndex]);

  useEffect(() => {
    const prev = prevIsCompleteRef.current;
    prevIsCompleteRef.current = isBlockComplete;
    if (!prev && isBlockComplete) {
      setFeedback("correct");
      window.setTimeout(() => setFeedback(null), 900);
    }
  }, [isBlockComplete]);

  const check = (placedEndings: Array<string | null>) => {
    if (!canCheck || isChecking) return;
    setIsChecking(true);

    const norm = (s: string) => String(s ?? "").trim().toLowerCase();
    const nextStatuses: Outcome[] = block.fans.map((fan, idx) => {
      const chosen = String(placedEndings[idx] ?? "").trim();
      const isCorrect = norm(chosen) === norm(fan.correctEnding);
      registerFirst(slotKey(blockIndex, idx), isCorrect);
      return isCorrect ? "correct" : "incorrect";
    });

    setStatuses(nextStatuses);

    const allCorrect = nextStatuses.every((s) => s === "correct");
    if (allCorrect) {
      window.setTimeout(() => {
        setIsChecking(false);
      }, 1000);
      return;
    }

    const nextAttempt = attempt + 1;
    setAttempt(nextAttempt);

    if (nextAttempt === 1) {
      // reset everything
      window.setTimeout(() => {
        setPlaced([null, null, null]);
        setStatuses([null, null, null]);
        setSelectedTokenId(null);
        setBank(tokensFromEndings(block.allEndings));
        setIsChecking(false);
      }, 1000);
      return;
    }

    if (nextAttempt === 2) {
      // keep correct, reset incorrect
      window.setTimeout(() => {
        const keep: Array<string | null> = [null, null, null];
        const returned: string[] = [];
        for (let i = 0; i < 3; i++) {
          const st = nextStatuses[i];
          const v = placedEndings[i];
          if (st === "correct") keep[i] = v;
          else if (v) returned.push(v);
        }
        setPlaced(keep);
        // Keep already solved fans highlighted green in subsequent attempts.
        setStatuses(nextStatuses.map((s) => (s === "correct" ? "correct" : null)));
        setSelectedTokenId(null);
        setBank((prev) => shuffle([...prev, ...returned.map((e) => createToken(e))]));
        setIsChecking(false);
      }, 1000);
      return;
    }

    // attempt 3+: needed correct endings + one incorrect distractor
    window.setTimeout(() => {
      const keep: Array<string | null> = [null, null, null];
      const needed: string[] = [];
      for (let i = 0; i < 3; i++) {
        const st = nextStatuses[i];
        const v = placedEndings[i];
        if (st === "correct") keep[i] = v;
        else needed.push(block.fans[i]!.correctEnding);
      }

      const correctSet = new Set(block.fans.map((f) => norm(f.correctEnding)));
      const wrongCandidates = block.incorrectEndings.filter((e) => !correctSet.has(norm(e)));
      const wrongPool =
        wrongCandidates.length > 0
          ? wrongCandidates
          : block.allEndings.filter((e) => !correctSet.has(norm(e)));
      const wrongEnding = wrongPool[Math.floor(Math.random() * wrongPool.length)] ?? block.incorrectEndings[0]!;

      setPlaced(keep);
      // Keep already solved fans highlighted green in subsequent attempts.
      setStatuses(nextStatuses.map((s) => (s === "correct" ? "correct" : null)));
      setSelectedTokenId(null);
      setBank(shuffle([...needed, wrongEnding].map((e) => createToken(e))));
      setIsChecking(false);
    }, 1000);
  };

  useEffect(() => {
    if (skipAutoCheckRef.current) {
      // wait until reset is actually applied (all fans cleared)
      if (placed.every((x) => x === null)) {
        skipAutoCheckRef.current = false;
      }
      return;
    }
    // Prevent re-check loop after the block is already solved.
    if (isBlockComplete) return;
    if (!canCheck) return;
    if (isChecking) return;
    check(placed);
  }, [canCheck, isChecking, placed, isBlockComplete]);

  const pickEnding = (tokenId: string) => {
    if (isChecking) return;
    setSelectedTokenId((prev) => (prev === tokenId ? null : tokenId));
  };

  const onFanClick = (fanIndex: number) => {
    if (isChecking) return;
    if (statuses[fanIndex] === "correct") return;
    const current = placed[fanIndex];

    if (current) {
      setPlaced((prev) => {
        const next = [...prev];
        next[fanIndex] = null;
        return next;
      });
      setBank((prev) => shuffle([...prev, createToken(current)]));
      setStatuses((prev) => {
        const next = [...prev];
        next[fanIndex] = null;
        return next;
      });
      return;
    }

    if (!selectedTokenId) return;
    const token = bank.find((t) => t.id === selectedTokenId);
    if (!token) return;
    setPlaced((prev) => {
      const next = [...prev];
      next[fanIndex] = token.ending;
      return next;
    });
    setBank((prev) => prev.filter((t) => t.id !== selectedTokenId));
    setSelectedTokenId(null);
    setStatuses((prev) => {
      const next = [...prev];
      next[fanIndex] = null;
      return next;
    });
  };

  const fillCorrect = () => {
    if (isChecking) return;
    setPlaced(block.fans.map((f) => f.correctEnding));
    setBank([]);
    setSelectedTokenId(null);
    setStatuses([null, null, null]);
  };

  const fillRandom = () => {
    if (isChecking) return;
    const pool = shuffle(block.allEndings);
    setPlaced([pool[0] ?? null, pool[1] ?? null, pool[2] ?? null]);
    setBank(tokensFromEndings(pool.slice(3)));
    setSelectedTokenId(null);
    setStatuses([null, null, null]);
  };

  useTestDebugShortcuts({
    disabled: isChecking,
    onFillRandom: fillRandom,
    onFillCorrect: fillCorrect,
    allowWhenTyping: true,
  });

  const handleNextBlock = () => {
    if (isChecking) return;
    if (!isBlockComplete) return;
    if (blockIndex >= exerciseBlocks.length - 1) return;
    setBlockIndex((b) => b + 1);
  };

  const finishTest = () => {
    if (isChecking) return;
    if (completedRef.current) return;
    completedRef.current = true;
    const result: TestResult = {
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount: correctCountRef.current,
      incorrectCount: incorrectCountRef.current,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    onComplete(result);
  };

  useTestAutoRun({
    totalSteps: exerciseBlocks.length,
    fillRandom,
    fillCorrect,
    submitCurrent: handleNextBlock,
    disabled: isChecking,
  });

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      {/* Header (same pattern as test-02-main) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={blockIndex}
            onChange={(e) => setBlockIndex(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {exerciseBlocks.map((_, idx) => (
              <option key={idx} value={idx}>
                Задание {idx + 1}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {blockIndex + 1} из {exerciseBlocks.length}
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

      {/* Instruction (as in screenshot) */}
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>Найти окончания слов</div>
        <div style={{ marginTop: 6, fontSize: 16, fontWeight: 600, color: "#334155" }}>
          Выберите слог и подставьте его в конец слова
        </div>
      </div>

      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="rounded-full bg-green-500 p-8 text-6xl text-white">✓</div>
        </div>
      )}

      {/* Bank */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginBottom: 24 }}>
        {bank.map((token) => {
          const active = selectedTokenId === token.id;
          const disabled = isChecking;
          return (
            <button
              key={token.id}
              type="button"
              onClick={() => pickEnding(token.id)}
              disabled={disabled}
              style={{
                borderRadius: 8,
                border: "2px solid transparent",
                borderColor: active ? "#60a5fa" : "transparent",
                background: active ? "#ffffff" : "#f1f5f9",
                color: "#0f172a",
                padding: "8px 14px",
                fontSize: 20,
                fontWeight: 500,
                boxShadow: active ? "0 0 0 3px rgba(96,165,250,0.35)" : "none",
                transition: "box-shadow 120ms ease, background-color 120ms ease, border-color 120ms ease, opacity 120ms ease",
                opacity: disabled ? 0.45 : 1,
                cursor: disabled ? "not-allowed" : "pointer",
              }}
            >
              {token.ending}
            </button>
          );
        })}
      </div>

      {/* Fans */}
      <div className="mx-auto grid w-full max-w-[1100px] grid-cols-1 gap-8 md:grid-cols-3">
        {block.fans.map((fan, idx) => (
          <FanCard
            key={idx}
            fan={fan}
            chosenEnding={placed[idx]}
            status={statuses[idx]}
            isChecking={isChecking}
            onClick={() => onFanClick(idx)}
          />
        ))}
      </div>

      {isBlockComplete && !isChecking && blockIndex < exerciseBlocks.length - 1 && (
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
          <button
            type="button"
            onClick={handleNextBlock}
            disabled={isChecking}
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
              cursor: isChecking ? "default" : "pointer",
              opacity: isChecking ? 0.6 : 1,
            }}
          >
            Дальше &gt;
          </button>
        </div>
      )}

      {isBlockComplete && !isChecking && blockIndex === exerciseBlocks.length - 1 && (
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={finishTest}
            disabled={isChecking}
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
              cursor: isChecking ? "default" : "pointer",
              opacity: isChecking ? 0.6 : 1,
            }}
          >
            Завершить
          </button>
        </div>
      )}
    </div>
  );
}

