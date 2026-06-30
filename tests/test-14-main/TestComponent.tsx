"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import type { TestComponentProps, TestResult } from "../shared/TestInterface";
import {
  DIFFICULTY_PRESETS,
  cleanPhrase,
  getImageSrc,
  getTasksForLevel,
  type PhraseItem,
} from "./tasks-data";

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

type ActivePhrase = { text: string; image: string };

function toActivePhrases(items: PhraseItem[]): ActivePhrase[] {
  return items.map((p) => ({ text: cleanPhrase(p.phrase), image: p.image }));
}

export default function Test14Main({ config, onComplete }: TestComponentProps) {
  const [difficultyId, setDifficultyId] = useState(DIFFICULTY_PRESETS[0]!.id);
  const [currentTaskIndex, setCurrentTaskIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [selectedPhrase, setSelectedPhrase] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<"correct" | "incorrect" | null>(null);
  const [phraseItems, setPhraseItems] = useState<ActivePhrase[]>([]);
  const [phrases, setPhrases] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [readyToProceed, setReadyToProceed] = useState(false);
  const startedAtRef = useRef(new Date().toISOString());
  const completedRef = useRef(false);

  const preset = useMemo(
    () => DIFFICULTY_PRESETS.find((p) => p.id === difficultyId) ?? DIFFICULTY_PRESETS[0]!,
    [difficultyId],
  );

  const tasks = useMemo(() => getTasksForLevel(preset.level), [preset.level]);
  const task = tasks[currentTaskIndex];
  const pictureCount = preset.pictureCount;

  const imageGridClass =
    pictureCount === 4
      ? "grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2"
      : pictureCount === 3
        ? "grid min-h-0 flex-1 grid-cols-3 gap-1.5 sm:gap-2"
        : "grid min-h-0 flex-1 grid-cols-2 gap-1.5 sm:gap-2";

  const unmatchedPhrases = phrases.filter((p) => !matches[p]);
  const phraseBankClass =
    unmatchedPhrases.length === 1
      ? "flex shrink-0 justify-center gap-1.5 sm:gap-2"
      : unmatchedPhrases.length === 2
        ? "mx-auto grid w-full max-w-3xl shrink-0 grid-cols-2 gap-1.5 sm:gap-2"
        : unmatchedPhrases.length === 3
          ? "grid shrink-0 grid-cols-3 gap-1.5 sm:gap-2"
          : "grid shrink-0 grid-cols-2 gap-1.5 sm:gap-2";

  useEffect(() => {
    setCurrentTaskIndex(0);
    setMatches({});
    setSelectedPhrase(null);
    setSelectedImage(null);
    setReadyToProceed(false);
  }, [difficultyId]);

  useEffect(() => {
    if (!task) return;
    const selected = toActivePhrases(task.phrases.slice(0, pictureCount));
    setPhraseItems(selected);
    setPhrases(shuffle(selected.map((p) => p.text)));
    setImages(selected.map((p) => p.image));
    setMatches({});
    setSelectedPhrase(null);
    setSelectedImage(null);
    setReadyToProceed(false);
  }, [currentTaskIndex, task, pictureCount]);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const checkMatch = (phrase: string, image: string) => {
    const item = phraseItems.find((p) => p.text === phrase);
    const isCorrect = item?.image === image;
    setFeedback(isCorrect ? "correct" : "incorrect");
    if (isCorrect) {
      setMatches((m) => ({ ...m, [phrase]: image }));
      setCorrectCount((c) => c + 1);
      setSelectedPhrase(null);
      setSelectedImage(null);
      const newMatches = { ...matches, [phrase]: image };
      if (Object.keys(newMatches).length === phrases.length) {
        window.setTimeout(() => {
          setFeedback(null);
          setReadyToProceed(true);
        }, 900);
        return;
      }
    } else {
      setIncorrectCount((c) => c + 1);
      setSelectedPhrase(null);
      setSelectedImage(null);
    }
    setTimeout(() => setFeedback(null), 1000);
  };

  const onPhraseClick = (phrase: string) => {
    if (matches[phrase]) return;
    if (selectedImage) {
      checkMatch(phrase, selectedImage);
    } else setSelectedPhrase(selectedPhrase === phrase ? null : phrase);
  };

  const onImageClick = (image: string) => {
    if (Object.values(matches).includes(image)) return;
    if (selectedPhrase) {
      checkMatch(selectedPhrase, image);
    } else setSelectedImage(selectedImage === image ? null : image);
  };

  const handleFinish = () => {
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
  };

  const handleNextTask = () => {
    if (currentTaskIndex >= tasks.length - 1) return;
    setCurrentTaskIndex((i) => i + 1);
  };

  if (!task || phrases.length === 0) return null;
  const isLastTask = currentTaskIndex === tasks.length - 1;

  return (
    <div className="box-border flex h-[min(100dvh,950px)] min-h-0 flex-col overflow-hidden bg-gray-50 px-[2%] pt-[1%]">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
        <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 shadow sm:mb-2 sm:gap-3 sm:p-3">
          <div className="w-full text-base font-bold text-slate-900 sm:text-lg md:text-xl">
            {typeof config.seqNum === "number" ? `${config.seqNum}. ` : ""}
            {config.name}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              value={difficultyId}
              onChange={(e) => setDifficultyId(e.target.value)}
              className="max-w-[11rem] rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:max-w-none sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор сложности"
            >
              {DIFFICULTY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={currentTaskIndex}
              onChange={(e) => setCurrentTaskIndex(Number(e.target.value))}
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900 sm:px-3 sm:py-2 sm:text-sm"
              aria-label="Выбор задания"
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
            <span className="font-mono text-sm sm:text-base">{formatTime(seconds)}</span>
            <button
              type="button"
              onClick={handleFinish}
              className="rounded-full border-0 bg-[#5540F0] px-4 py-1.5 text-sm font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:px-6 sm:py-2 sm:text-base"
            >
              Завершить тест
            </button>
          </div>
        </div>

        <p className="mb-1 shrink-0 text-center text-[clamp(0.95rem,2.2vw,1.5rem)] font-semibold leading-tight text-slate-900 sm:mb-2">
          Подберите подпись к картинке
        </p>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 sm:gap-2">
          {unmatchedPhrases.length > 0 ? (
            <div className={phraseBankClass}>
              {unmatchedPhrases.map((p) => {
                const phraseSelected = selectedPhrase === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPhraseClick(p)}
                    className={[
                      "min-w-0 rounded-lg px-2 py-1.5 text-center text-[clamp(0.8rem,1.8vw,1.35rem)] font-medium leading-tight sm:px-3 sm:py-2",
                      unmatchedPhrases.length > 1 ? "w-full" : "max-w-md",
                      phraseSelected ? "bg-[#e0f2fe] ring-2 ring-blue-400" : "bg-slate-100 hover:bg-slate-200",
                    ].join(" ")}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="shrink-0" />
          )}

          <div className={imageGridClass}>
            {images.map((img) => {
              const imageSelected = selectedImage === img;
              const matchedPhrase = Object.entries(matches).find(([, v]) => v === img)?.[0] ?? null;
              const imageMatched = Boolean(matchedPhrase);
              const alt = phraseItems.find((p) => p.image === img)?.text ?? img;

              return (
                <div key={img} className="flex min-h-0 min-w-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => onImageClick(img)}
                    disabled={imageMatched}
                    className={[
                      "flex min-h-0 flex-1 items-center justify-center rounded-md border bg-white p-1.5 sm:p-2",
                      imageMatched ? "border-green-500" : "border-slate-900/40",
                      imageSelected ? "ring-2 ring-blue-400" : "",
                      imageMatched ? "cursor-default" : "hover:ring-2 hover:ring-blue-200",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <img
                      alt={alt}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full object-contain"
                      src={getImageSrc(img)}
                    />
                  </button>

                  {matchedPhrase ? (
                    <div className="shrink-0 rounded-lg border-2 border-green-500 bg-[#ecfdf5] px-2 py-1.5 text-center text-[clamp(0.75rem,1.6vw,1.2rem)] font-medium leading-tight text-slate-900 sm:px-3 sm:py-2">
                      {matchedPhrase}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {readyToProceed ? (
            <div className="mt-1 flex shrink-0 justify-center sm:mt-2">
              <button
                type="button"
                onClick={isLastTask ? handleFinish : handleNextTask}
                className="h-9 min-w-[10rem] rounded-full border-0 bg-[#10b981] px-6 text-base font-normal text-white transition-[filter] hover:brightness-95 active:brightness-90 sm:h-11 sm:min-w-[15rem] sm:text-xl"
              >
                {isLastTask ? "Завершить" : "Дальше >"}
              </button>
            </div>
          ) : null}
        </div>

        <div className="h-[2%] shrink-0" aria-hidden />
      </div>

      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div
            className={`rounded-full p-6 text-5xl sm:p-8 sm:text-6xl ${feedback === "correct" ? "bg-green-500 text-white" : "bg-red-500 text-white"}`}
          >
            {feedback === "correct" ? "✓" : "✗"}
          </div>
        </div>
      )}
    </div>
  );
}
