"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import tasksRaw from "./tasks.json";

type SlotQuestion = "Кто?" | "Что делает?" | "Что делают?" | "Что?" | "Кого?" | "Кого?/Что?";

type WordDef = { id: number; word: string; question: SlotQuestion };
type PhraseDef = { id: number; phrase: string; image: string; words: [WordDef, WordDef, WordDef] };
type TaskDef = PhraseDef[]; // always 4 phrases per task

type LevelIndex = 0 | 1 | 2;
type ResultState = "idle" | "ok" | "bad";
type SlotState = [string | null, string | null, string | null];

type WordToken = { id: string; text: string; cat: 0 | 1 | 2 };

const TASKS = tasksRaw as unknown as TaskDef[];
const LEVEL_LABELS = ["1", "2", "3"] as const;

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function phraseCountForLevel(level: LevelIndex) {
  return level + 2;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function PhrasePicture({ image, alt }: { image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = `/tests/test-27-main/media/images/${image}`;
  if (failed) {
    return (
      <div className="mb-3 flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br from-sky-50 to-sky-100 px-3 text-center text-sm leading-snug text-slate-600">
        {alt}
      </div>
    );
  }
  return (
    <div className="mb-3 aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100">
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

function buildTokens(taskNumber: number, phrases: PhraseDef[]): WordToken[] {
  const tokens: WordToken[] = [];
  phrases.forEach((p, pi) => {
    const base = `task${taskNumber}-p${pi}`;
    tokens.push({ id: `${base}-who`, text: p.words[0].word, cat: 0 });
    tokens.push({ id: `${base}-does`, text: p.words[1].word, cat: 1 });
    tokens.push({ id: `${base}-obj`, text: p.words[2].word, cat: 2 });
  });
  return tokens;
}

export default function Test27Main({ config, onComplete }: TestComponentProps) {
  const [levelIdx, setLevelIdx] = useState<LevelIndex>(0);
  const [taskIdx, setTaskIdx] = useState(0); // 0..16
  const [readyToProceed, setReadyToProceed] = useState(false);

  const [slots, setSlots] = useState<SlotState[]>([]);
  const [results, setResults] = useState<ResultState[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Порядок слов в банке по колонкам; задаётся при старте уровня/задания. */
  const [bankOrderByCat, setBankOrderByCat] = useState<[string[], string[], string[]]>([
    [],
    [],
    [],
  ]);

  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);
  const tokenByIdRef = useRef<Map<string, WordToken>>(new Map());
  const validatedKeyRef = useRef<Set<string>>(new Set());

  const task = TASKS[taskIdx];
  const phrases = useMemo(() => {
    if (!task) return [] as PhraseDef[];
    return task.slice(0, phraseCountForLevel(levelIdx));
  }, [task, levelIdx]);

  const taskNumber = taskIdx + 1;

  const objColumnLabel = useMemo(() => {
    const hints = new Set(phrases.map((p) => p.words[2].question));
    if (hints.size === 1) return phrases[0]?.words[2].question ?? "Что?";
    return "Кого?/Что?";
  }, [phrases]);

  const initRound = useCallback(() => {
    if (!task) return;
    const list = task.slice(0, phraseCountForLevel(levelIdx));
    const tokens = buildTokens(taskNumber, list);
    setBankOrderByCat([
      shuffle(tokens.filter((t) => t.cat === 0).map((t) => t.id)),
      shuffle(tokens.filter((t) => t.cat === 1).map((t) => t.id)),
      shuffle(tokens.filter((t) => t.cat === 2).map((t) => t.id)),
    ]);
    const m = new Map<string, WordToken>();
    tokens.forEach((t) => m.set(t.id, t));
    tokenByIdRef.current = m;
    validatedKeyRef.current.clear();
    setSlots(list.map(() => [null, null, null]));
    setResults(list.map(() => "idle"));
    setSelectedId(null);
    setReadyToProceed(false);
  }, [task, levelIdx, taskNumber]);

  useEffect(() => {
    initRound();
  }, [taskIdx, levelIdx, initRound]);

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  function clearValidatedForPhrase(pi: number) {
    const s = validatedKeyRef.current;
    for (const k of [...s]) {
      if (k.startsWith(`${pi}:`)) s.delete(k);
    }
  }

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

  const allTokens = useMemo(() => buildTokens(taskNumber, phrases), [taskNumber, phrases]);

  const bankByCat = useMemo(() => {
    if (!task) return [[], [], []] as [WordToken[], WordToken[], WordToken[]];
    const placed = new Set<string>();
    slots.forEach((row) => row.forEach((id) => id && placed.add(id)));
    const free = allTokens.filter((t) => !placed.has(t.id));
    const sortByOrder = (items: WordToken[], order: string[]) => {
      const idx = new Map(order.map((id, i) => [id, i]));
      return [...items].sort((a, b) => (idx.get(a.id) ?? 0) - (idx.get(b.id) ?? 0));
    };
    return [
      sortByOrder(
        free.filter((x) => x.cat === 0),
        bankOrderByCat[0],
      ),
      sortByOrder(
        free.filter((x) => x.cat === 1),
        bankOrderByCat[1],
      ),
      sortByOrder(
        free.filter((x) => x.cat === 2),
        bankOrderByCat[2],
      ),
    ] as [WordToken[], WordToken[], WordToken[]];
  }, [task, allTokens, slots, bankOrderByCat]);

  function placeToken(phraseIdx: number, slotIdx: 0 | 1 | 2, tokenId: string) {
    if (readyToProceed) return;
    if (results[phraseIdx] === "ok") return;
    clearValidatedForPhrase(phraseIdx);
    setResults((prev) => {
      const next = [...prev];
      if (next[phraseIdx] === "bad") next[phraseIdx] = "idle";
      return next;
    });
    setSlots((prev) => {
      const next = prev.map((row) => [...row]) as SlotState[];
      for (let i = 0; i < next.length; i += 1) {
        for (let j = 0; j < 3; j += 1) {
          if (next[i][j] === tokenId) next[i][j] = null;
        }
      }
      next[phraseIdx][slotIdx] = tokenId;
      return next;
    });
    setSelectedId(null);
  }

  function clearSlot(phraseIdx: number, slotIdx: 0 | 1 | 2) {
    if (readyToProceed) return;
    if (results[phraseIdx] === "ok") return;
    clearValidatedForPhrase(phraseIdx);
    setSlots((prev) => {
      const next = prev.map((row) => [...row]) as SlotState[];
      next[phraseIdx][slotIdx] = null;
      return next;
    });
    setResults((prev) => {
      const next = [...prev];
      if (next[phraseIdx] === "bad") next[phraseIdx] = "idle";
      return next;
    });
  }

  function onSlotClick(phraseIdx: number, slotIdx: 0 | 1 | 2) {
    if (readyToProceed) return;
    if (results[phraseIdx] === "ok") return;
    const cur = slots[phraseIdx]?.[slotIdx];
    if (selectedId) {
      placeToken(phraseIdx, slotIdx, selectedId);
      return;
    }
    if (cur) clearSlot(phraseIdx, slotIdx);
  }

  function onBankClick(tok: WordToken) {
    if (readyToProceed) return;
    setSelectedId((s) => (s === tok.id ? null : tok.id));
  }

  // авто-проверка при заполнении 3 секторов
  useEffect(() => {
    phrases.forEach((p, pi) => {
      if (results[pi] !== "idle") return;
      const tri = slots[pi];
      if (!tri || !tri.every(Boolean)) return;
      const vKey = `${pi}:${tri.join("|")}`;
      if (validatedKeyRef.current.has(vKey)) return;
      validatedKeyRef.current.add(vKey);
      const texts = tri.map((id) => (id ? tokenByIdRef.current.get(id)?.text ?? "" : "")) as [
        string,
        string,
        string,
      ];
      const ok =
        texts[0].toLowerCase() === p.words[0].word.toLowerCase() &&
        texts[1].toLowerCase() === p.words[1].word.toLowerCase() &&
        texts[2].toLowerCase() === p.words[2].word.toLowerCase();
      setResults((prev) => {
        if (prev[pi] !== "idle") return prev;
        const next = [...prev];
        next[pi] = ok ? "ok" : "bad";
        return next;
      });
      if (ok) setCorrectCount((c) => c + 1);
      else setIncorrectCount((c) => c + 1);
    });
  }, [slots, results, phrases]);

  const allOk = results.length > 0 && results.every((r) => r === "ok");

  useEffect(() => {
    if (!allOk) return;
    const t = window.setTimeout(() => setReadyToProceed(true), 900);
    return () => window.clearTimeout(t);
  }, [allOk]);

  const isLastTask = taskIdx >= TASKS.length - 1;

  const handleNextTask = () => {
    if (!readyToProceed) return;
    if (isLastTask) return;
    setTaskIdx((i) => Math.min(TASKS.length - 1, i + 1));
  };

  if (!task) return null;

  return (
    <div className="min-h-screen bg-gray-50 p-3 md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
          <div className="w-full text-xl font-bold text-slate-900">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={levelIdx + 1}
              onChange={(e) => {
                const next = Number(e.target.value);
                const nextIdx = (Math.max(1, Math.min(3, Math.trunc(next))) - 1) as LevelIndex;
                setLevelIdx(nextIdx);
                setTaskIdx(0);
              }}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
              aria-label="Выбор уровня"
              disabled={readyToProceed}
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
              disabled={readyToProceed}
            >
              {TASKS.map((_, idx) => (
                <option key={idx} value={idx}>
                  Задание {idx + 1}
                </option>
              ))}
            </select>
            <div className="text-lg font-semibold">
              Задание {taskIdx + 1} из {TASKS.length}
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

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#0f172a", lineHeight: 1.1 }}>
            Составьте фразу по картинке
          </div>
        </div>

        <div className="mb-3 rounded-2xl border border-gray-200 bg-white p-3 shadow md:p-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(
              [
                { title: "Кто?", cat: 0 as const, color: "emerald" as const },
                { title: "Что делает?", cat: 1 as const, color: "indigo" as const },
                { title: objColumnLabel, cat: 2 as const, color: "orange" as const },
              ] as const
            ).map(({ title, cat, color }) => (
              <div key={`${title}-${cat}`}>
                <h3 className="mb-2 text-center text-sm font-bold tracking-wide text-gray-700">
                  {title}
                </h3>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {bankByCat[cat].map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      draggable
                      disabled={readyToProceed}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("tokenId", tok.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onClick={() => onBankClick(tok)}
                      className={[
                        "rounded-full border-2 px-2.5 py-1.5 text-base font-semibold shadow-sm transition-colors",
                        selectedId === tok.id
                          ? color === "emerald"
                            ? "border-emerald-500 bg-emerald-100 text-emerald-900"
                            : color === "indigo"
                            ? "border-indigo-500 bg-indigo-100 text-indigo-900"
                            : "border-orange-500 bg-orange-100 text-orange-900"
                          : color === "emerald"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-400"
                          : color === "indigo"
                          ? "border-indigo-200 bg-indigo-50 text-indigo-900 hover:border-indigo-400"
                          : "border-orange-200 bg-orange-50 text-orange-900 hover:border-orange-400",
                      ].join(" ")}
                    >
                      {tok.text.toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:justify-center">
          {phrases.map((p, pi) => {
            const res = results[pi];
            const frame =
              res === "ok"
                ? "border-green-500 bg-green-50 ring-2 ring-green-400"
                : res === "bad"
                ? "border-red-500 bg-red-50 ring-2 ring-red-400"
                : "border-gray-200 bg-white";
            return (
              <div
                key={`${taskIdx}-${p.image}-${pi}`}
                className={`flex min-w-0 flex-1 flex-col rounded-2xl border-2 p-4 shadow-sm lg:max-w-[280px] ${frame}`}
              >
                <PhrasePicture image={p.image} alt={p.phrase} />
                <div className="grid grid-cols-3 gap-2">
                  {([0, 1, 2] as const).map((si) => {
                    const id = slots[pi]?.[si];
                    const tok = id ? tokenByIdRef.current.get(id) : null;
                    const label = p.words[si].question;
                    const filled = Boolean(tok);
                    return (
                      <button
                        key={`${pi}-${si}`}
                        type="button"
                        onClick={() => onSlotClick(pi, si)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const tid = e.dataTransfer.getData("tokenId");
                          if (tid) placeToken(pi, si, tid);
                        }}
                        disabled={readyToProceed}
                        className={[
                          "min-h-[62px] min-w-0 rounded-xl px-2 py-2 text-center transition-colors",
                          filled ? "border-2 border-solid" : "border-2 border-dashed",
                          res === "ok"
                            ? "border-green-400 bg-green-50"
                            : res === "bad"
                            ? "border-red-400 bg-red-50"
                            : filled
                            ? "border-gray-300 bg-white hover:border-indigo-400"
                            : "border-gray-300 bg-gray-50 hover:border-indigo-400",
                        ].join(" ")}
                      >
                        <div className="text-[10px] font-semibold leading-tight text-gray-400">{label}</div>
                        <div className="text-sm font-bold leading-tight text-gray-900">{tok?.text ?? "—"}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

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

