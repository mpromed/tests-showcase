"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TestComponentProps } from "../shared/TestInterface";
import dataRaw from "./data.json";

const MEDIA_BASE = "/tests/test-25-main/media";
const ASSET_VERSION = "2026-05-08";

/** URL к файлу в public/tests/test-25-main/media (картинки вида images/1_1.png, звук audio/word_1_1.mp3 — как в data.json). */
function mediaUrl(pathUnderMedia: string): string {
  const p = pathUnderMedia.replace(/^\/+/, "");
  return `${MEDIA_BASE}/${p}?v=${ASSET_VERSION}`;
}
const MAX_WRONG_PHASE1 = 3;
const MAX_WRONG_MULTI_STEP = 3;

type RawWord = { id: number; text: string; image: string; audio: string };
type WordSet = { id: number; words: RawWord[] };

type WordItem = {
  key: string;
  text: string;
  image: string;
  audio: string;
};

const WORD_SETS = dataRaw as WordSet[];

function makeWordItem(setId: number, w: RawWord): WordItem {
  const imageFile = w.image.replace(/^images\//, "");
  return {
    key: `${setId}-${w.id}`,
    text: w.text,
    image: `images/${imageFile}`,
    audio: `audio/${w.audio.replace(/^audio\//, "")}`,
  };
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pairsFromSize(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) out.push([i, j]);
  }
  return out;
}

function triplesFromSize(n: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      for (let k = j + 1; k < n; k += 1) out.push([i, j, k]);
    }
  }
  return out;
}

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Остановить текущий звук (файлы word_*.mp3 из media/audio). */
function stopAudioSession(playbackRef: { current: HTMLAudioElement | null }) {
  window.speechSynthesis?.cancel();
  playbackRef.current?.pause();
  playbackRef.current = null;
}

function speakRu(text: string, onDone: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    window.setTimeout(onDone, 600);
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ru-RU";
  u.onend = () => onDone();
  u.onerror = () => window.setTimeout(onDone, 600);
  window.speechSynthesis.speak(u);
  // Safety: если onend не пришёл
  window.setTimeout(onDone, Math.min(5000, 900 + text.length * 120));
}

function isAutoplayDenied(err: unknown): boolean {
  return typeof err === "object" && err !== null && "name" in err && (err as DOMException).name === "NotAllowedError";
}

type Phase = 1 | 2 | 3;
type Phase1Pass = "main" | "retry";

export default function Test25Main({ config, onComplete }: TestComponentProps) {
  const [level, setLevel] = useState<1 | 2>(1);
  const [taskIndex, setTaskIndex] = useState(0);

  const [phase, setPhase] = useState<Phase>(1);
  const [p1Pass, setP1Pass] = useState<Phase1Pass>("main");
  const [p1Queue, setP1Queue] = useState<number[]>([]);
  const [p1RetryBuffer, setP1RetryBuffer] = useState<number[]>([]);
  const [p1Wrong, setP1Wrong] = useState(0);

  const [p2Ri, setP2Ri] = useState(0);
  const [p2Attempt, setP2Attempt] = useState(1);
  const [p2Selected, setP2Selected] = useState<Set<string>>(() => new Set());
  const [p2BatchBusy, setP2BatchBusy] = useState(false);
  const [p2BatchFlash, setP2BatchFlash] = useState<{ keys: Set<string>; kind: "ok" | "bad" } | null>(
    null,
  );
  const [p2Step, setP2Step] = useState(0);
  const [p2Wrong, setP2Wrong] = useState(0);
  const [p2Locked, setP2Locked] = useState<Set<string>>(() => new Set());

  const [p3Ri, setP3Ri] = useState(0);
  const [p3Attempt, setP3Attempt] = useState(1);
  const [p3Selected, setP3Selected] = useState<Set<string>>(() => new Set());
  const [p3BatchBusy, setP3BatchBusy] = useState(false);
  const [p3BatchFlash, setP3BatchFlash] = useState<{ keys: Set<string>; kind: "ok" | "bad" } | null>(
    null,
  );
  const [p3Step, setP3Step] = useState(0);
  const [p3Wrong, setP3Wrong] = useState(0);
  const [p3Locked, setP3Locked] = useState<Set<string>>(() => new Set());

  const [gridOrder, setGridOrder] = useState<WordItem[]>([]);
  const [audioLocked, setAudioLocked] = useState(true);
  const [feedback, setFeedback] = useState<{ key: string; kind: "ok" | "bad" } | null>(null);
  const [readyToFinish, setReadyToFinish] = useState(false);
  const [textFallbackKeys, setTextFallbackKeys] = useState<Set<string>>(() => new Set());

  const [completedCount, setCompletedCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  /** Активное воспроизведение: только URL вида …/media/audio/word_1_1.mp3 из data.json */
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  /** Инкремент на каждый новый play / последовательность — отбрасывать колбэки от предыдущего Audio. */
  const playTokenRef = useRef(0);
  const startedAtIsoRef = useRef<string>("");
  const elapsedMsRef = useRef<number>(0);
  const completedRef = useRef(false);
  const seqCancelRef = useRef<(() => void) | null>(null);
  const p1InitedRef = useRef(false);

  const completedCountRef = useRef(completedCount);
  const incorrectCountRef = useRef(incorrectCount);
  completedCountRef.current = completedCount;
  incorrectCountRef.current = incorrectCount;

  const pool = useMemo(() => {
    const group = WORD_SETS[taskIndex];
    if (!group) return [] as WordItem[];
    const words = group.words.map((w) => makeWordItem(group.id, w));
    return level === 1 ? words.slice(0, 4) : words.slice(0, 6);
  }, [taskIndex, level]);

  const phase2Rounds = useMemo(() => {
    if (pool.length < 2) return [] as WordItem[][];
    const n = pool.length;
    const count = level === 1 ? 3 : 4;
    const pairs = shuffle(pairsFromSize(n)).slice(0, count);
    return pairs.map(([a, b]) => [pool[a], pool[b]]);
  }, [pool, level, taskIndex]);

  const phase3Rounds = useMemo(() => {
    if (pool.length < 3) return [] as WordItem[][];
    const n = pool.length;
    const count = level === 1 ? 3 : 4;
    const triples = shuffle(triplesFromSize(n)).slice(0, count);
    return triples.map(([a, b, c]) => [pool[a], pool[b], pool[c]]);
  }, [pool, level, taskIndex]);

  const p1HeadIdx = p1Queue[0] ?? null;
  const p1Target = p1HeadIdx != null ? pool[p1HeadIdx] ?? null : null;

  const gridSize = pool.length;

  const gridClass =
    gridSize === 6
      ? "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:gap-5"
      : "grid grid-cols-2 gap-4 md:gap-6";

  useEffect(() => {
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    const t = window.setInterval(() => {
      elapsedMsRef.current += 100;
      setElapsedMs(elapsedMsRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  const resetSession = useCallback(() => {
    p1InitedRef.current = false;
    stopAudioSession(playbackRef);
    seqCancelRef.current?.();
    seqCancelRef.current = null;
    completedRef.current = false;
    startedAtIsoRef.current = new Date().toISOString();
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setCompletedCount(0);
    setIncorrectCount(0);
    setPhase(1);
    setP1Pass("main");
    setP1RetryBuffer([]);
    setP1Wrong(0);
    setP2Ri(0);
    setP2Attempt(1);
    setP2Selected(new Set());
    setP2BatchBusy(false);
    setP2BatchFlash(null);
    setP2Step(0);
    setP2Wrong(0);
    setP2Locked(new Set());
    setP3Ri(0);
    setP3Attempt(1);
    setP3Selected(new Set());
    setP3BatchBusy(false);
    setP3BatchFlash(null);
    setP3Step(0);
    setP3Wrong(0);
    setP3Locked(new Set());
    setReadyToFinish(false);
    setFeedback(null);
    setTextFallbackKeys(new Set());
    if (!pool.length) {
      setP1Queue([]);
      return;
    }
    setP1Queue(Array.from({ length: pool.length }, (_, i) => i));
  }, [pool]);

  useEffect(() => {
    resetSession();
  }, [taskIndex, level, resetSession]);

  /** После commit непустой очереди этапа 1 — иначе эффект «пустой очереди» срабатывает до setState и пропускает этап 1. */
  useEffect(() => {
    if (p1Queue.length > 0) p1InitedRef.current = true;
  }, [p1Queue]);

  const playOneWord = useCallback((w: WordItem, onDone: () => void) => {
    const token = ++playTokenRef.current;
    const url = mediaUrl(w.audio);
    playbackRef.current?.pause();
    if (playbackRef.current) playbackRef.current = null;
    const a = new Audio(url);
    playbackRef.current = a;

    const finishIfCurrent = () => {
      if (playTokenRef.current !== token) return;
      if (playbackRef.current === a) playbackRef.current = null;
      onDone();
    };

    a.addEventListener("ended", () => finishIfCurrent(), { once: true });
    a.addEventListener(
      "error",
      () => {
        if (playTokenRef.current !== token) return;
        if (playbackRef.current !== a) return;
        const code = a.error?.code;
        if (code === MediaError.MEDIA_ERR_ABORTED) {
          if (playbackRef.current === a) playbackRef.current = null;
          return;
        }
        stopAudioSession(playbackRef);
        if (playTokenRef.current !== token) return;
        speakRu(w.text, finishIfCurrent);
      },
      { once: true },
    );
    void a.play().catch((err: unknown) => {
      if (playTokenRef.current !== token) return;
      if (playbackRef.current !== a) return;
      if (isAutoplayDenied(err)) {
        if (playbackRef.current === a) playbackRef.current = null;
        return;
      }
      stopAudioSession(playbackRef);
      if (playTokenRef.current !== token) return;
      speakRu(w.text, finishIfCurrent);
    });
  }, []);

  const playSequential = useCallback(
    (items: WordItem[], onCompleteSeq: () => void) => {
      playTokenRef.current += 1;
      stopAudioSession(playbackRef);
      seqCancelRef.current?.();
      let cancelled = false;
      seqCancelRef.current = () => {
        cancelled = true;
      };
      setAudioLocked(true);
      let i = 0;
      const step = () => {
        if (cancelled) return;
        if (i >= items.length) {
          setAudioLocked(false);
          onCompleteSeq();
          return;
        }
        const w = items[i];
        i += 1;
        playOneWord(w, step);
      };
      step();
    },
    [playOneWord],
  );

  useEffect(() => {
    if (readyToFinish || !pool.length) return;
    if (phase !== 1 || !p1Target) return;
    stopAudioSession(playbackRef);
    seqCancelRef.current?.();
    seqCancelRef.current = null;
    setAudioLocked(true);
    playOneWord(p1Target, () => setAudioLocked(false));
    setGridOrder(shuffle([...pool]));
    return () => {
      stopAudioSession(playbackRef);
    };
  }, [phase, p1Target?.key, pool, readyToFinish, playOneWord]);

  useEffect(() => {
    if (readyToFinish || phase !== 2) return;
    const round = phase2Rounds[p2Ri];
    if (!round) return;
    playSequential(round, () => {});
    setGridOrder(shuffle([...pool]));
    setP2Step(0);
    setP2Wrong(0);
    setP2Locked(new Set());
    return () => {
      seqCancelRef.current?.();
    };
  }, [phase, p2Ri, phase2Rounds, pool, readyToFinish, playSequential]);

  useEffect(() => {
    if (readyToFinish || phase !== 3) return;
    const round = phase3Rounds[p3Ri];
    if (!round) return;
    playSequential(round, () => {});
    setGridOrder(shuffle([...pool]));
    setP3Step(0);
    setP3Wrong(0);
    setP3Locked(new Set());
    return () => {
      seqCancelRef.current?.();
    };
  }, [phase, p3Ri, phase3Rounds, pool, readyToFinish, playSequential]);

  useEffect(() => {
    if (phase !== 1 || !p1InitedRef.current || p1Queue.length > 0) return;
    if (p1Pass === "main") {
      if (p1RetryBuffer.length > 0) {
        setP1Pass("retry");
        setP1Queue([...p1RetryBuffer]);
        setP1RetryBuffer([]);
        setP1Wrong(0);
      } else {
        setPhase(2);
        setP2Ri(0);
        setP2Attempt(1);
        setP2Selected(new Set());
        setP2BatchBusy(false);
        setP2BatchFlash(null);
        setP2Step(0);
        setP2Wrong(0);
        setP2Locked(new Set());
      }
    } else {
      setPhase(2);
      setP2Ri(0);
      setP2Attempt(1);
      setP2Selected(new Set());
      setP2BatchBusy(false);
      setP2BatchFlash(null);
      setP2Step(0);
      setP2Wrong(0);
      setP2Locked(new Set());
    }
  }, [phase, p1Queue, p1Pass, p1RetryBuffer]);

  useEffect(() => {
    if (phase !== 2) return;
    if (p2Ri >= phase2Rounds.length && phase2Rounds.length > 0) {
      setPhase(3);
      setP3Ri(0);
      setP3Attempt(1);
      setP3Selected(new Set());
      setP3BatchBusy(false);
      setP3BatchFlash(null);
      setP3Step(0);
      setP3Wrong(0);
      setP3Locked(new Set());
    }
  }, [phase, p2Ri, phase2Rounds]);

  useEffect(() => {
    if (phase !== 3) return;
    if (p3Ri >= phase3Rounds.length && phase3Rounds.length > 0) {
      setReadyToFinish(true);
      stopAudioSession(playbackRef);
      seqCancelRef.current?.();
      setAudioLocked(false);
    }
  }, [phase, p3Ri, phase3Rounds]);

  const finishTest = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete({
      testId: config.id,
      answers: [],
      totalTime: elapsedMsRef.current,
      correctCount: completedCountRef.current,
      incorrectCount: incorrectCountRef.current,
      startedAt: startedAtIsoRef.current || new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });
  }, [config.id, onComplete]);

  const handleReplay = useCallback(() => {
    if (feedback || readyToFinish) return;
    setFeedback(null);
    stopAudioSession(playbackRef);
    seqCancelRef.current?.();
    if (phase === 1 && p1Target) {
      setAudioLocked(true);
      playOneWord(p1Target, () => setAudioLocked(false));
      return;
    }
    if (phase === 2) {
      const round = phase2Rounds[p2Ri];
      if (round) playSequential(round, () => {});
      return;
    }
    if (phase === 3) {
      const round = phase3Rounds[p3Ri];
      if (round) playSequential(round, () => {});
    }
  }, [
    feedback,
    readyToFinish,
    phase,
    p1Target,
    phase2Rounds,
    p2Ri,
    phase3Rounds,
    p3Ri,
    playOneWord,
    playSequential,
  ]);

  const advancePhase1AfterCorrect = useCallback(() => {
    setP1Queue((q) => q.slice(1));
    setP1Wrong(0);
    setFeedback(null);
  }, []);

  const advancePhase1AfterFail = useCallback((failedIdx: number, pass: Phase1Pass) => {
    setP1Queue((q) => q.slice(1));
    setP1Wrong(0);
    setP1RetryBuffer((b) => (pass === "main" ? [...b, failedIdx] : b));
    setFeedback(null);
  }, []);

  const handlePhase1Click = useCallback(
    (clicked: WordItem) => {
      if (!p1Target || audioLocked || feedback) return;
      if (clicked.key !== p1Target.key) {
        setIncorrectCount((c) => c + 1);
        setFeedback({ key: clicked.key, kind: "bad" });
        const nextWrong = p1Wrong + 1;
        setP1Wrong(nextWrong);
        window.setTimeout(() => {
          setFeedback(null);
          if (nextWrong >= MAX_WRONG_PHASE1 && p1HeadIdx != null) {
            advancePhase1AfterFail(p1HeadIdx, p1Pass);
          }
        }, 550);
        return;
      }
      setCompletedCount((c) => c + 1);
      setFeedback({ key: clicked.key, kind: "ok" });
      window.setTimeout(() => {
        advancePhase1AfterCorrect();
      }, 550);
    },
    [
      p1Target,
      audioLocked,
      feedback,
      p1Wrong,
      p1HeadIdx,
      p1Pass,
      advancePhase1AfterCorrect,
      advancePhase1AfterFail,
    ],
  );

  const goNextP2Round = useCallback(() => {
    setP2Ri((r) => r + 1);
    setP2Attempt(1);
    setP2Selected(new Set());
    setP2BatchBusy(false);
    setP2BatchFlash(null);
    setP2Step(0);
    setP2Wrong(0);
    setP2Locked(new Set());
    setFeedback(null);
  }, []);

  const validateP2Batch = useCallback(
    (round: WordItem[], selected: Set<string>) => {
      setP2BatchBusy(true);
      const roundKeys = new Set(round.map((w) => w.key));
      const allCorrect = [...selected].every((key) => roundKeys.has(key));

      if (allCorrect) {
        setCompletedCount((c) => c + round.length);
        setP2BatchFlash({ keys: new Set(selected), kind: "ok" });
        window.setTimeout(() => {
          setP2BatchFlash(null);
          setP2BatchBusy(false);
          goNextP2Round();
        }, 450);
        return;
      }

      setIncorrectCount((c) => c + 1);
      setP2BatchFlash({ keys: new Set(selected), kind: "bad" });
      window.setTimeout(() => {
        setP2BatchFlash(null);
        setP2Selected(new Set());
        setP2BatchBusy(false);
        setP2Attempt((attempt) => {
          const next = Math.min(3, attempt + 1);
          if (next === 3) {
            setP2Step(0);
            setP2Wrong(0);
          }
          return next;
        });
      }, 550);
    },
    [goNextP2Round],
  );

  const handlePhase2Click = useCallback(
    (clicked: WordItem) => {
      const round = phase2Rounds[p2Ri];
      if (!round || audioLocked) return;

      if (p2Attempt < 3) {
        if (p2BatchBusy) return;
        const nextSelected = new Set(p2Selected);
        if (nextSelected.has(clicked.key)) {
          nextSelected.delete(clicked.key);
        } else if (nextSelected.size < round.length) {
          nextSelected.add(clicked.key);
        } else {
          return;
        }
        setP2Selected(nextSelected);
        if (nextSelected.size === round.length) {
          validateP2Batch(round, nextSelected);
        }
        return;
      }

      if (feedback || p2Locked.has(clicked.key)) return;
      const target = round[p2Step];
      if (!target) return;
      if (clicked.key !== target.key) {
        setIncorrectCount((c) => c + 1);
        setFeedback({ key: clicked.key, kind: "bad" });
        const nw = p2Wrong + 1;
        setP2Wrong(nw);
        window.setTimeout(() => {
          setFeedback(null);
          if (nw >= MAX_WRONG_MULTI_STEP) {
            goNextP2Round();
          }
        }, 550);
        return;
      }
      setCompletedCount((c) => c + 1);
      setFeedback({ key: clicked.key, kind: "ok" });
      setP2Locked((prev) => new Set(prev).add(clicked.key));
      window.setTimeout(() => {
        setFeedback(null);
        if (p2Step >= 1) {
          goNextP2Round();
        } else {
          setP2Step(1);
          setP2Wrong(0);
        }
      }, 450);
    },
    [
      phase2Rounds,
      p2Ri,
      p2Attempt,
      p2Selected,
      p2BatchBusy,
      p2Step,
      p2Wrong,
      p2Locked,
      audioLocked,
      feedback,
      goNextP2Round,
      validateP2Batch,
    ],
  );

  const goNextP3Round = useCallback(() => {
    setP3Ri((r) => r + 1);
    setP3Attempt(1);
    setP3Selected(new Set());
    setP3BatchBusy(false);
    setP3BatchFlash(null);
    setP3Step(0);
    setP3Wrong(0);
    setP3Locked(new Set());
    setFeedback(null);
  }, []);

  const validateP3Batch = useCallback(
    (round: WordItem[], selected: Set<string>) => {
      setP3BatchBusy(true);
      const roundKeys = new Set(round.map((w) => w.key));
      const allCorrect = [...selected].every((key) => roundKeys.has(key));

      if (allCorrect) {
        setCompletedCount((c) => c + round.length);
        setP3BatchFlash({ keys: new Set(selected), kind: "ok" });
        window.setTimeout(() => {
          setP3BatchFlash(null);
          setP3BatchBusy(false);
          goNextP3Round();
        }, 450);
        return;
      }

      setIncorrectCount((c) => c + 1);
      setP3BatchFlash({ keys: new Set(selected), kind: "bad" });
      window.setTimeout(() => {
        setP3BatchFlash(null);
        setP3Selected(new Set());
        setP3BatchBusy(false);
        setP3Attempt((attempt) => {
          const next = Math.min(3, attempt + 1);
          if (next === 3) {
            setP3Step(0);
            setP3Wrong(0);
          }
          return next;
        });
      }, 550);
    },
    [goNextP3Round],
  );

  const handlePhase3Click = useCallback(
    (clicked: WordItem) => {
      const round = phase3Rounds[p3Ri];
      if (!round || audioLocked) return;

      if (p3Attempt < 3) {
        if (p3BatchBusy) return;
        const nextSelected = new Set(p3Selected);
        if (nextSelected.has(clicked.key)) {
          nextSelected.delete(clicked.key);
        } else if (nextSelected.size < round.length) {
          nextSelected.add(clicked.key);
        } else {
          return;
        }
        setP3Selected(nextSelected);
        if (nextSelected.size === round.length) {
          validateP3Batch(round, nextSelected);
        }
        return;
      }

      if (feedback || p3Locked.has(clicked.key)) return;
      const target = round[p3Step];
      if (!target) return;
      if (clicked.key !== target.key) {
        setIncorrectCount((c) => c + 1);
        setFeedback({ key: clicked.key, kind: "bad" });
        const nw = p3Wrong + 1;
        setP3Wrong(nw);
        window.setTimeout(() => {
          setFeedback(null);
          if (nw >= MAX_WRONG_MULTI_STEP) {
            goNextP3Round();
          }
        }, 550);
        return;
      }
      setCompletedCount((c) => c + 1);
      setFeedback({ key: clicked.key, kind: "ok" });
      setP3Locked((prev) => new Set(prev).add(clicked.key));
      window.setTimeout(() => {
        setFeedback(null);
        if (p3Step >= 2) {
          goNextP3Round();
        } else {
          setP3Step((s) => s + 1);
          setP3Wrong(0);
        }
      }, 450);
    },
    [
      phase3Rounds,
      p3Ri,
      p3Attempt,
      p3Selected,
      p3BatchBusy,
      p3Step,
      p3Wrong,
      p3Locked,
      audioLocked,
      feedback,
      goNextP3Round,
      validateP3Batch,
    ],
  );

  const handleImageClick = useCallback(
    (item: WordItem) => {
      if (phase === 1) handlePhase1Click(item);
      else if (phase === 2) handlePhase2Click(item);
      else if (phase === 3) handlePhase3Click(item);
    },
    [phase, handlePhase1Click, handlePhase2Click, handlePhase3Click],
  );

  const handleLevelChange = (next: 1 | 2) => {
    setLevel(next);
    setTaskIndex(0);
  };

  const progressLabel = useMemo(() => {
    if (!pool.length) return "";
    if (phase === 1) return "";
    if (phase === 2) {
      const total = phase2Rounds.length;
      return `Этап 2: пара ${Math.min(p2Ri + 1, total)} из ${total} · шаг ${p2Step + 1}/2`;
    }
    const total = phase3Rounds.length;
    return `Этап 3: тройка ${Math.min(p3Ri + 1, total)} из ${total} · шаг ${p3Step + 1}/3`;
  }, [
    pool.length,
    phase,
    phase2Rounds.length,
    p2Ri,
    p2Step,
    phase3Rounds.length,
    p3Ri,
    p3Step,
  ]);

  const totalTasks = WORD_SETS.length;
  const isLastTask = taskIndex >= totalTasks - 1;

  const handleNextTask = useCallback(() => {
    if (isLastTask) return;
    // Важно: сбрасываем состояние ДО смены taskIndex, иначе на переходном рендере
    // могут сработать эффекты этапа 3 со "старыми" p3Ri/phase и снова выставить readyToFinish=true.
    p1InitedRef.current = false;
    stopAudioSession(playbackRef);
    seqCancelRef.current?.();
    seqCancelRef.current = null;
    setReadyToFinish(false);
    setFeedback(null);
    setTextFallbackKeys(new Set());
    setAudioLocked(true);
    setPhase(1);
    setP1Pass("main");
    setP1Queue([]);
    setP1RetryBuffer([]);
    setP1Wrong(0);
    setP2Ri(0);
    setP2Attempt(1);
    setP2Selected(new Set());
    setP2BatchBusy(false);
    setP2BatchFlash(null);
    setP2Step(0);
    setP2Wrong(0);
    setP2Locked(new Set());
    setP3Ri(0);
    setP3Attempt(1);
    setP3Selected(new Set());
    setP3BatchBusy(false);
    setP3BatchFlash(null);
    setP3Step(0);
    setP3Wrong(0);
    setP3Locked(new Set());
    setTaskIndex((i) => Math.min(totalTasks - 1, i + 1));
  }, [isLastTask, totalTasks]);

  if (!pool.length) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-8 text-center shadow">
        <p className="text-slate-600">Нет данных для задания.</p>
      </div>
    );
  }

  return (
    <div
      className={[
        gridSize === 6 ? "mx-auto max-w-5xl" : "mx-auto max-w-4xl",
        "h-full min-h-0 w-full px-3 pt-3 pb-6",
        "flex flex-col",
        "overflow-hidden",
      ].join(" ")}
    >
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

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4 shadow">
        <div className="w-full text-xl font-bold text-slate-900">
          {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
          {config.name}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={level}
            onChange={(e) => handleLevelChange(Number(e.target.value) as 1 | 2)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор уровня"
          >
            <option value={1}>Уровень 1 (4 слова)</option>
            <option value={2}>Уровень 2 (6 слов)</option>
          </select>
          <select
            value={taskIndex}
            onChange={(e) => setTaskIndex(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            aria-label="Выбор задания"
          >
            {WORD_SETS.map((_, idx) => (
              <option key={idx} value={idx}>
                Задание {idx + 1}
              </option>
            ))}
          </select>
          <div className="text-lg font-semibold">
            Задание {taskIndex + 1} из {totalTasks}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-semibold text-green-600">✓ {completedCount}</span>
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

      {progressLabel ? (
        <p className="mb-1 text-center text-[11px] leading-tight text-slate-500">{progressLabel}</p>
      ) : null}

      <div style={{ textAlign: "center", marginBottom: 8, marginTop: 6 }}>
        <div
          style={{
            fontSize: 22,
            fontWeight: 500,
            color: "#0f172a",
            lineHeight: 1.1,
          }}
        >
          Покажите, где…
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-lg md:p-6">
          <div className="mb-4 flex justify-center">
            <button
              type="button"
              disabled={Boolean(feedback || readyToFinish || p2BatchBusy || p3BatchBusy)}
              onClick={handleReplay}
              className={[
                "inline-flex items-center justify-center gap-3 rounded-full px-6 py-3 text-base font-semibold text-white transition-colors",
                "bg-green-500",
                audioLocked || feedback ? "cursor-not-allowed opacity-80" : "hover:bg-green-600",
              ]
                .filter(Boolean)
                .join(" ")}
              style={
                audioLocked
                  ? {
                      animation: "listenGlow 1.2s ease-in-out infinite",
                      willChange: "transform, filter, box-shadow, background-color",
                    }
                  : undefined
              }
              aria-label="Послушайте"
            >
              <span>Послушайте</span>
              <span aria-hidden className="text-xl">
                🔊
              </span>
            </button>
          </div>

          <div className={[gridClass, "min-h-0 flex-1 auto-rows-fr overflow-hidden"].join(" ")}>
            {gridOrder.map((item) => {
              const src = mediaUrl(item.image);
              const stepFeedback =
                (phase === 1 ||
                  (phase === 2 && p2Attempt >= 3) ||
                  (phase === 3 && p3Attempt >= 3)) &&
                feedback?.key === item.key
                  ? feedback.kind
                  : null;

              let ring = "";
              if (phase === 2) {
                if (p2BatchFlash?.keys.has(item.key)) {
                  ring =
                    p2BatchFlash.kind === "ok"
                      ? "ring-4 ring-inset ring-emerald-500"
                      : "ring-4 ring-inset ring-red-500";
                } else if (p2Attempt < 3 && p2Selected.has(item.key)) {
                  ring = "ring-4 ring-inset ring-blue-500";
                } else if (p2Attempt >= 3 && p2Locked.has(item.key)) {
                  ring = "ring-4 ring-inset ring-emerald-500";
                } else if (stepFeedback === "ok") {
                  ring = "ring-4 ring-inset ring-emerald-500";
                } else if (stepFeedback === "bad") {
                  ring = "ring-4 ring-inset ring-red-500";
                }
              } else if (phase === 3) {
                if (p3BatchFlash?.keys.has(item.key)) {
                  ring =
                    p3BatchFlash.kind === "ok"
                      ? "ring-4 ring-inset ring-emerald-500"
                      : "ring-4 ring-inset ring-red-500";
                } else if (p3Attempt < 3 && p3Selected.has(item.key)) {
                  ring = "ring-4 ring-inset ring-blue-500";
                } else if (p3Attempt >= 3 && p3Locked.has(item.key)) {
                  ring = "ring-4 ring-inset ring-emerald-500";
                } else if (stepFeedback === "ok") {
                  ring = "ring-4 ring-inset ring-emerald-500";
                } else if (stepFeedback === "bad") {
                  ring = "ring-4 ring-inset ring-red-500";
                }
              } else if (stepFeedback === "ok") {
                ring = "ring-4 ring-inset ring-emerald-500";
              } else if (stepFeedback === "bad") {
                ring = "ring-4 ring-inset ring-red-500";
              }

              const locked =
                (phase === 2 && p2Attempt >= 3 && p2Locked.has(item.key)) ||
                (phase === 3 && p3Attempt >= 3 && p3Locked.has(item.key));
              const batchBusy = (phase === 2 && p2BatchBusy) || (phase === 3 && p3BatchBusy);
              return (
                <button
                  key={`${phase}-${p1Target?.key ?? ""}-${p2Ri}-${p3Ri}-${item.key}`}
                  type="button"
                  disabled={Boolean(audioLocked || readyToFinish || locked || batchBusy || feedback)}
                  onMouseUp={(e) => e.currentTarget.blur()}
                  onTouchEnd={(e) => e.currentTarget.blur()}
                  onClick={() => handleImageClick(item)}
                  className={[
                    "group relative h-full w-full rounded-2xl border-2 border-slate-200 bg-slate-50 shadow-md focus:outline-none disabled:pointer-events-none disabled:opacity-60",
                    ring,
                  ].join(" ")}
                >
                  <div className="h-full w-full overflow-hidden rounded-2xl transition-transform group-hover:scale-[1.02]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {textFallbackKeys.has(item.key) ? (
                      <div className="flex h-full w-full items-center justify-center p-4 text-center text-xl font-semibold text-slate-800">
                        {item.text}
                      </div>
                    ) : (
                      <img
                        src={src}
                        alt=""
                        className="h-full w-full object-contain p-2"
                        draggable={false}
                        onError={() =>
                          setTextFallbackKeys((prev) => {
                            const next = new Set(prev);
                            next.add(item.key);
                            return next;
                          })
                        }
                        onLoad={(e) => {
                          const el = e.currentTarget;
                          if (el.naturalWidth <= 1 && el.naturalHeight <= 1) {
                            setTextFallbackKeys((prev) => {
                              const next = new Set(prev);
                              next.add(item.key);
                              return next;
                            });
                          }
                        }}
                      />
                    )}
                  </div>
                  {audioLocked && !feedback && !batchBusy ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-white/40 text-sm font-medium text-slate-600">
                      Слушайте…
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      {readyToFinish && !isLastTask && (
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

      {readyToFinish && isLastTask && (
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
