import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Film,
  HelpCircle,
  Image as ImageIcon,
  Lightbulb,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import type { AnswerStyle, QuizQuestion } from "../types/game";
import {
  AudioQuestionPlayer,
  ImageQuestionCard,
  VideoQuestionPlayer,
} from "./MediaPlayers";
import { VoiceAnswerInput } from "./VoiceAnswerInput";

interface QuizArenaProps {
  section: "zakovat" | "topishmoqlar" | "mantiqiy";
  sectionTitle: string;
  sectionSubtitle: string;
  initialQuestions: QuizQuestion[];
  showMediaFilters?: boolean;
  onSelectSpeakText: (text: string, label: string, autoTrigger?: boolean) => void;
  onScoreEarned: (points: number) => void;
}

const LETTERS = ["A", "B", "C", "D"];

export const QuizArena: React.FC<QuizArenaProps> = ({
  section,
  sectionTitle,
  sectionSubtitle,
  initialQuestions,
  showMediaFilters = false,
  onSelectSpeakText,
  onScoreEarned,
}) => {
  // Pre-game Poll ("So'rovnoma") state
  const [pollConfirmed, setPollConfirmed] = useState(false);
  const [includeImage, setIncludeImage] = useState(true);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [includeVideo, setIncludeVideo] = useState(true);
  const [pollError, setPollError] = useState<string | null>(null);

  const [questions, setQuestions] = useState<QuizQuestion[]>(initialQuestions);
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>("test");
  const [currentIdx, setCurrentIdx] = useState(0);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [oralVerdict, setOralVerdict] = useState<{
    isCorrect: boolean;
    userAnswer: string;
    feedbackUz: string;
  } | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  const [roundScore, setRoundScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  // Reset poll and state whenever section changes
  useEffect(() => {
    setPollConfirmed(false);
    setIncludeImage(true);
    setIncludeAudio(true);
    setIncludeVideo(true);
    setPollError(null);
    setQuestions(initialQuestions);
    setAnswerStyle("test");
    setCurrentIdx(0);
    setSelectedOption(null);
    setOralVerdict(null);
    setEvalError(null);
    setShowHint(false);
    setRoundScore(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setIsFinished(false);
  }, [section, initialQuestions]);

  const filteredQuestions = useMemo(() => {
    if (!showMediaFilters) return questions;
    return questions.filter((q) => {
      if (q.mediaKind === "image") return includeImage;
      if (q.mediaKind === "audio") return includeAudio;
      if (q.mediaKind === "video") return includeVideo;
      return true;
    });
  }, [questions, showMediaFilters, includeImage, includeAudio, includeVideo]);

  const activeQuestion = filteredQuestions[currentIdx];

  useEffect(() => {
    if (!pollConfirmed || !activeQuestion || isFinished) return;
    const textToRead = `${activeQuestion.title}. ${activeQuestion.prompt}`;
    onSelectSpeakText(
      textToRead,
      `${sectionTitle} · ${activeQuestion.mediaLabel}`,
      false
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollConfirmed, activeQuestion?.id, isFinished]);

  const handleConfirmPoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (showMediaFilters && !includeImage && !includeAudio && !includeVideo) {
      setPollError("Kamida bitta savol turini (ptichkani) belgilang.");
      return;
    }
    setPollError(null);
    setCurrentIdx(0);
    setSelectedOption(null);
    setOralVerdict(null);
    setEvalError(null);
    setShowHint(false);
    setIsFinished(false);
    setPollConfirmed(true);
  };

  const handleSelectOption = (idx: number) => {
    if (!activeQuestion || selectedOption !== null) return;
    setSelectedOption(idx);
    setAnsweredCount((c) => c + 1);
    if (idx === activeQuestion.correctIndex) {
      setCorrectCount((c) => c + 1);
      setRoundScore((s) => s + activeQuestion.points);
      onScoreEarned(activeQuestion.points);
    }
  };

  const handleOralSubmit = async (userAnswer: string) => {
    if (!activeQuestion || oralVerdict) return;
    setIsEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch("/api/evaluate-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: activeQuestion.prompt,
          expectedAnswers: activeQuestion.acceptedAnswers,
          userAnswer,
          explanation: activeQuestion.explanation,
        }),
      });
      const data = (await res.json()) as {
        isCorrect?: boolean;
        feedbackUz?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Javobni tekshirib bo'lmadi.");
      }

      const isCorrect = Boolean(data.isCorrect);
      setOralVerdict({
        isCorrect,
        userAnswer,
        feedbackUz:
          data.feedbackUz ||
          (isCorrect
            ? "Barakalla, javobingiz to'g'ri!"
            : "Afsuski, bu javob to'g'ri kelmadi."),
      });
      setAnsweredCount((c) => c + 1);
      if (isCorrect) {
        setCorrectCount((c) => c + 1);
        setRoundScore((s) => s + activeQuestion.points);
        onScoreEarned(activeQuestion.points);
      }
    } catch (err) {
      setEvalError(
        err instanceof Error
          ? err.message
          : "Javobni baholashda xatolik yuz berdi."
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < filteredQuestions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
      setOralVerdict(null);
      setEvalError(null);
      setShowHint(false);
    } else {
      setIsFinished(true);
    }
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setSelectedOption(null);
    setOralVerdict(null);
    setEvalError(null);
    setShowHint(false);
    setRoundScore(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setIsFinished(false);
  };

  // Pre-Game So'rovnoma Screen
  if (!pollConfirmed) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="border-b border-stone-100 pb-4">
          <p className="text-xs font-semibold text-blue-700">
            O'yin oldidan so'rovnoma
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            {sectionTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{sectionSubtitle}</p>
        </div>

        <form onSubmit={handleConfirmPoll} className="mt-6 space-y-6">
          {/* Media checkboxes (ptichka) for Zakovat */}
          {showMediaFilters && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Qaysi turdagi savollar ishtirok etsin? (ptichka bilan belgilang)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  {
                    id: "img",
                    label: "Rasmli savollar",
                    checked: includeImage,
                    toggle: () => setIncludeImage((v) => !v),
                    icon: ImageIcon,
                  },
                  {
                    id: "aud",
                    label: "Audioli savollar",
                    checked: includeAudio,
                    toggle: () => setIncludeAudio((v) => !v),
                    icon: Volume2,
                  },
                  {
                    id: "vid",
                    label: "Videoli savollar",
                    checked: includeVideo,
                    toggle: () => setIncludeVideo((v) => !v),
                    icon: Film,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked={item.checked}
                      onClick={item.toggle}
                      className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        item.checked
                          ? "border-blue-600 bg-blue-50/70 text-slate-900"
                          : "border-stone-200 bg-stone-50 text-slate-500"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${
                            item.checked ? "text-blue-700" : "text-slate-400"
                          }`}
                        />
                        <span className="text-sm font-semibold">
                          {item.label}
                        </span>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                          item.checked
                            ? "border-blue-700 bg-blue-700 text-white"
                            : "border-stone-300 bg-white text-transparent"
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Answer Mode Choice for ALL quiz sections */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              Javob berish usulini tanlang:
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setAnswerStyle("test")}
                className={`flex min-h-[64px] items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                  answerStyle === "test"
                    ? "border-blue-600 bg-blue-50/70 text-slate-900"
                    : "border-stone-200 bg-white text-slate-700 hover:bg-stone-50"
                }`}
              >
                <div>
                  <p className="text-sm font-bold">Test orqali</p>
                  <p className="text-xs text-slate-500">
                    4 ta tayyor javob variantidan birini tanlaysiz
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    answerStyle === "test"
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-stone-300 bg-white text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAnswerStyle("oral")}
                className={`flex min-h-[64px] items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                  answerStyle === "oral"
                    ? "border-blue-600 bg-blue-50/70 text-slate-900"
                    : "border-stone-200 bg-white text-slate-700 hover:bg-stone-50"
                }`}
              >
                <div>
                  <p className="text-sm font-bold">Og'zaki va yozma orqali</p>
                  <p className="text-xs text-slate-500">
                    Mikrofon orqali gapirib yoki yozib javob berasiz
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    answerStyle === "oral"
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-stone-300 bg-white text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          </div>

          {pollError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {pollError}
            </p>
          )}

          <div className="flex items-center justify-between border-t border-stone-100 pt-4">
            <span className="text-xs text-slate-500">
              Tanlangan savollar:{" "}
              <strong className="font-mono text-slate-900 tabular-nums">
                {filteredQuestions.length} ta
              </strong>
            </span>
            <button
              type="submit"
              className="flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <span>Boshlash</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    );
  }

  const isAnswered =
    answerStyle === "test" ? selectedOption !== null : oralVerdict !== null;
  const isCurrentCorrect =
    answerStyle === "test"
      ? selectedOption === activeQuestion?.correctIndex
      : Boolean(oralVerdict?.isCorrect);

  return (
    <div className="space-y-6">
      {/* Section Header + Poll Reconfigure Button */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {filteredQuestions.length} ta savol ·{" "}
            {answerStyle === "test" ? "Test usuli" : "Og'zaki va yozma"} ·{" "}
            <span className="tabular-nums">{roundScore} ball</span>
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            {sectionTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setPollConfirmed(false)}
          className="flex min-h-[40px] self-start items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-stone-50 whitespace-nowrap"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>So'rovnomani o'zgartirish</span>
        </button>
      </div>

      {/* Finished / Round Summary View */}
      {isFinished ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Trophy className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Bo'lim yakunlandi!
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {sectionTitle} bo'yicha natijangiz bilan tanishing
          </p>

          <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 border-y border-stone-100 py-5">
            <div>
              <p className="text-xs text-slate-500">To'g'ri javoblar</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {correctCount}/{answeredCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Aniqlik</p>
              <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
                {answeredCount > 0
                  ? Math.round((correctCount / answeredCount) * 100)
                  : 0}
                %
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">To'plangan ball</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
                +{roundScore}
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={handleRestart}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Qayta o'ynash</span>
            </button>
          </div>
        </div>
      ) : activeQuestion ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          {/* Question Progress & Inline AI Speak Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                Savol {currentIdx + 1}/{filteredQuestions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeQuestion.mediaLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeQuestion.points} ball
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-50 whitespace-nowrap"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                <span>Ishora</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSelectSpeakText(
                    `${activeQuestion.title}. ${activeQuestion.prompt}`,
                    `${sectionTitle} · ${activeQuestion.mediaLabel}`,
                    true
                  )
                }
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>AI o'qib bersin</span>
              </button>
            </div>
          </div>

          {/* Question Title & Prompt */}
          <div className="mt-5 space-y-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                {activeQuestion.title}
              </h3>
              <p className="mt-2 text-base leading-relaxed text-slate-700 sm:text-[17px]">
                {activeQuestion.prompt}
              </p>
            </div>

            {activeQuestion.mediaKind === "image" && activeQuestion.imageSrc && (
              <ImageQuestionCard
                src={activeQuestion.imageSrc}
                alt={activeQuestion.imageAlt || activeQuestion.title}
                title={activeQuestion.title}
              />
            )}

            {activeQuestion.mediaKind === "audio" && activeQuestion.audioPreset && (
              <AudioQuestionPlayer
                preset={activeQuestion.audioPreset}
                title={activeQuestion.audioTitle || activeQuestion.title}
              />
            )}

            {activeQuestion.mediaKind === "video" && activeQuestion.videoScene && (
              <VideoQuestionPlayer
                scene={activeQuestion.videoScene}
                title={activeQuestion.videoTitle || activeQuestion.title}
              />
            )}

            {showHint && activeQuestion.hint && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>{activeQuestion.hint}</p>
              </div>
            )}

            {answerStyle === "test" ? (
              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                {activeQuestion.options.map((opt, idx) => {
                  const chosen = selectedOption === idx;
                  const isCorrectOpt = idx === activeQuestion.correctIndex;
                  let btnClass =
                    "border-stone-200 bg-white text-slate-800 hover:border-blue-500 hover:bg-blue-50/40";

                  if (selectedOption !== null) {
                    if (isCorrectOpt) {
                      btnClass =
                        "border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold";
                    } else if (chosen) {
                      btnClass = "border-red-500 bg-red-50 text-red-900";
                    } else {
                      btnClass = "border-stone-200 bg-stone-50 text-slate-400";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors sm:text-[15px] ${btnClass}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 font-mono text-xs font-bold text-slate-700">
                        {LETTERS[idx]}
                      </span>
                      <span className="flex-1">{opt}</span>
                      {selectedOption !== null && isCorrectOpt && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      )}
                      {selectedOption !== null && chosen && !isCorrectOpt && (
                        <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="pt-2">
                <VoiceAnswerInput
                  disabled={oralVerdict !== null}
                  isSubmitting={isEvaluating}
                  onSubmitAnswer={handleOralSubmit}
                />
                {evalError && (
                  <p className="mt-2 text-xs font-medium text-red-700" role="alert">
                    {evalError}
                  </p>
                )}
              </div>
            )}

            {isAnswered && (
              <div
                className={`mt-4 rounded-xl border p-4 ${
                  isCurrentCorrect
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-red-200 bg-red-50 text-red-950"
                }`}
              >
                <div className="flex items-start gap-3">
                  {isCurrentCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
                  )}
                  <div className="flex-1 space-y-1.5">
                    <p className="text-sm font-bold">
                      {isCurrentCorrect ? "To'g'ri javob!" : "Noto'g'ri javob"}
                    </p>
                    {oralVerdict && (
                      <p className="text-xs opacity-90">
                        Sizning javobingiz: "{oralVerdict.userAnswer}" —{" "}
                        {oralVerdict.feedbackUz}
                      </p>
                    )}
                    {!isCurrentCorrect && (
                      <p className="text-xs font-semibold">
                        To'g'ri javob:{" "}
                        {activeQuestion.options[activeQuestion.correctIndex]}
                      </p>
                    )}
                    <p className="text-sm leading-relaxed">
                      {activeQuestion.explanation}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectSpeakText(
                        `To'g'ri javob: ${activeQuestion.options[activeQuestion.correctIndex]}. ${activeQuestion.explanation}`,
                        "Javob izohi",
                        true
                      )
                    }
                    className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-blue-700" />
                    <span>Izohni AI o'qisin</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>
                      {currentIdx + 1 < filteredQuestions.length
                        ? "Keyingi savol"
                        : "Natijani ko'rish"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-600">
          Tanlangan turkumda savollar topilmadi.
        </div>
      )}
    </div>
  );
};
