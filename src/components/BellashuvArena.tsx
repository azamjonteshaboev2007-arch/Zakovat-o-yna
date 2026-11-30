import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  Plus,
  RotateCcw,
  Swords,
  Trophy,
  Users,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  MANTIQ_QUESTIONS,
  TOPISHMOQ_QUESTIONS,
  ZAKOVAT_QUESTIONS,
} from "../data/zakovatData";
import type { BellashuvConfig, RoomState } from "../types/game";
import {
  AudioQuestionPlayer,
  ImageQuestionCard,
  VideoQuestionPlayer,
} from "./MediaPlayers";
import { QrInviteCard } from "./QrInviteCard";
import { VoiceAnswerInput } from "./VoiceAnswerInput";

interface BellashuvArenaProps {
  room: RoomState;
  memberId: string;
  onJoinTeam: (teamId: string) => void;
  onAddTeam: () => void;
  onStartBellashuv: (config: BellashuvConfig) => void;
  onSubmitAnswer: (
    teamId: string,
    payload: { selectedOption?: number | null; answerText?: string }
  ) => void;
  onRevealQuestion: () => void;
  onNextQuestion: () => void;
  onResetBellashuv: () => void;
  onSelectSpeakText: (text: string, label: string, immediate?: boolean) => void;
}

const ALL_POOL = [
  ...ZAKOVAT_QUESTIONS,
  ...TOPISHMOQ_QUESTIONS,
  ...MANTIQ_QUESTIONS,
];
const LETTERS = ["A", "B", "C", "D"];

export const BellashuvArena: React.FC<BellashuvArenaProps> = ({
  room,
  memberId,
  onJoinTeam,
  onAddTeam,
  onStartBellashuv,
  onSubmitAnswer,
  onRevealQuestion,
  onNextQuestion,
  onResetBellashuv,
  onSelectSpeakText,
}) => {
  const { bellashuv } = room;

  const [secondsPerQuestion, setSecondsPerQuestion] = useState(30);
  const [questionCount, setQuestionCount] = useState(5);
  const [answerMode, setAnswerMode] = useState<"test" | "written" | "oral">(
    "test"
  );
  const [writtenDraft, setWrittenDraft] = useState("");
  const [copiedPin, setCopiedPin] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  const myTeam = useMemo(
    () =>
      room.teams.find((t) => t.members.some((m) => m.id === memberId)) || null,
    [room.teams, memberId]
  );

  const currentQuestion = useMemo(() => {
    if (bellashuv.status !== "active") return null;
    const qId = bellashuv.questionIds[bellashuv.currentIndex];
    return ALL_POOL.find((q) => q.id === qId) || null;
  }, [bellashuv.status, bellashuv.questionIds, bellashuv.currentIndex]);

  // Countdown ticker synced to server questionEndsAt
  useEffect(() => {
    if (
      bellashuv.status !== "active" ||
      bellashuv.revealed ||
      !bellashuv.questionEndsAt
    ) {
      setRemainingSec(0);
      return;
    }

    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((bellashuv.questionEndsAt! - Date.now()) / 1000)
      );
      setRemainingSec(diff);
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [bellashuv.status, bellashuv.revealed, bellashuv.questionEndsAt]);

  // Clear written input & sync AI speaker on new question
  useEffect(() => {
    setWrittenDraft("");
    if (bellashuv.status === "active" && currentQuestion) {
      onSelectSpeakText(
        `${currentQuestion.title}. ${currentQuestion.prompt}`,
        `Bellashuv · Savol ${bellashuv.currentIndex + 1}`,
        false
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id, bellashuv.status]);

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}?pin=${room.pin}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      setCopiedPin(false);
    }
  };

  // STATE 1: WAITING — Unlimited Teams Join + Bellashuv So'rovnomasi
  if (bellashuv.status === "waiting") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-xs font-semibold text-amber-700">
              Jamoa jamoaga qarshi · Xona {room.pin}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Bellashuv maydoni
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Xohlagancha jamoalar qo'shilishi mumkin. Bellashuv boshlangach
              tugagungacha yangi jamoa qo'shilishi yopiladi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <QrInviteCard pin={room.pin} />
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-stone-100 whitespace-nowrap"
            >
              {copiedPin ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>Taklif havolasi nusxalandi</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Xona havolasini nusxalash</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Participating Teams List */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                Bellashuvdagi jamoalar ({room.teams.length})
              </h3>
            </div>

            {!myTeam && (
              <button
                type="button"
                onClick={onAddTeam}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Yangi jamoa qo'shish</span>
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {room.teams.map((team) => {
              const isMine = myTeam?.id === team.id;
              return (
                <div
                  key={team.id}
                  style={{
                    backgroundColor: "#0f172a",
                    backgroundImage: team.theme.imageUrl
                      ? `linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.78) 100%), url("${team.theme.imageUrl}")`
                      : team.theme.background,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    color: team.theme.textColor,
                    borderColor: team.theme.borderColor,
                  }}
                  className="flex flex-col justify-between rounded-xl border p-4"
                >
                  <div>
                    <p className="font-display text-lg font-bold">{team.name}</p>
                    <p
                      style={{ color: team.theme.mutedTextColor }}
                      className="mt-0.5 text-xs"
                    >
                      {team.members.length > 0
                        ? team.members.map((m) => m.name).join(", ")
                        : "Hozircha a'zo yo'q"}
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-black/10">
                    {isMine ? (
                      <span className="text-xs font-semibold">
                        Sizning jamoangiz
                      </span>
                    ) : !myTeam ? (
                      <button
                        type="button"
                        onClick={() => onJoinTeam(team.id)}
                        className="w-full rounded-lg bg-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-black/25"
                      >
                        Qo'shilish
                      </button>
                    ) : (
                      <span
                        style={{ color: team.theme.mutedTextColor }}
                        className="text-xs"
                      >
                        Raqib jamoa
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bellashuv So'rovnomasi */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="font-display text-xl font-bold text-slate-900">
            Bellashuv so'rovnomasi
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Javob berish vaqti, savollar soni va javob usulini belgilang
          </p>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {/* Time per question */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Javob berish uchun vaqt
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[15, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSecondsPerQuestion(sec)}
                    className={`min-h-[44px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors ${
                      secondsPerQuestion === sec
                        ? "border-blue-700 bg-blue-50 text-blue-800"
                        : "border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100"
                    }`}
                  >
                    {sec} soniya
                  </button>
                ))}
              </div>
            </div>

            {/* Question count */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Nechta savol o'ynaladi?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[5, 8, 10, 12].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`min-h-[44px] rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors ${
                      questionCount === cnt
                        ? "border-blue-700 bg-blue-50 text-blue-800"
                        : "border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100"
                    }`}
                  >
                    {cnt} ta
                  </button>
                ))}
              </div>
            </div>

            {/* Answer mode */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Javob berish usuli
              </p>
              <div className="space-y-2">
                {[
                  { id: "test" as const, label: "Test orqali" },
                  { id: "written" as const, label: "Yozma orqali" },
                  { id: "oral" as const, label: "Og'zaki (mikrofon) orqali" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAnswerMode(m.id)}
                    className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3.5 text-left text-xs font-semibold transition-colors ${
                      answerMode === m.id
                        ? "border-blue-700 bg-blue-50 text-blue-800"
                        : "border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100"
                    }`}
                  >
                    <span>{m.label}</span>
                    {answerMode === m.id && <Check className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs text-amber-800">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Bellashuv boshlanganda tugagungacha hech kim qo'shila olmaydi.
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                onStartBellashuv({
                  secondsPerQuestion,
                  questionCount,
                  answerMode,
                })
              }
              className="flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <Swords className="h-4 w-4" />
              <span>Bellashuvni boshlash</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // STATE 3: FINISHED — Podium & Reset
  if (bellashuv.status === "finished") {
    const rankedTeams = [...room.teams].sort(
      (a, b) => (bellashuv.scores[b.id] || 0) - (bellashuv.scores[a.id] || 0)
    );

    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Trophy className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Bellashuv yakunlandi!
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Endi xohlagan yangi jamoalar keyingi bellashuvga qo'shilishi mumkin
          </p>
        </div>

        <div className="mx-auto mt-6 max-w-xl space-y-2.5">
          {rankedTeams.map((team, idx) => (
            <div
              key={team.id}
              style={{
                backgroundColor: "#0f172a",
                backgroundImage: team.theme.imageUrl
                  ? `linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.78) 100%), url("${team.theme.imageUrl}")`
                  : team.theme.background,
                backgroundSize: "cover",
                backgroundPosition: "center",
                color: team.theme.textColor,
                borderColor: team.theme.borderColor,
              }}
              className="flex items-center justify-between rounded-xl border px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/15 font-mono text-sm font-bold tabular-nums">
                  {idx + 1}
                </span>
                <div>
                  <p className="font-display text-lg font-bold">{team.name}</p>
                  <p
                    style={{ color: team.theme.mutedTextColor }}
                    className="text-xs"
                  >
                    {team.members.map((m) => m.name).join(", ") || "A'zolar"}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xl font-bold tabular-nums">
                {bellashuv.scores[team.id] || 0} ball
              </span>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onResetBellashuv}
            className="flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Yangi bellashuv tashkil qilish</span>
          </button>
        </div>
      </div>
    );
  }

  // STATE 2: ACTIVE — Synchronized Live Match (Locked!)
  const mySubmission = myTeam ? bellashuv.submissions[myTeam.id] : undefined;

  return (
    <div className="space-y-5">
      {/* Live Lock + Timer + Score Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
          <Lock className="h-4 w-4 text-amber-700" />
          <span>
            Bellashuv faol (qo'shilish yopiq) · Savol{" "}
            <span className="font-mono tabular-nums">
              {bellashuv.currentIndex + 1}/{bellashuv.questionIds.length}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2 text-white">
          <Clock className="h-4 w-4 text-amber-400" />
          <span className="font-mono text-sm font-bold tabular-nums">
            {bellashuv.revealed ? "Vaqt tugadi" : `${remainingSec} soniya`}
          </span>
        </div>
      </div>

      {/* Live Team Scores */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {room.teams.map((team) => {
          const submitted = Boolean(bellashuv.submissions[team.id]);
          return (
            <div
              key={team.id}
              style={{
                backgroundColor: "#0f172a",
                backgroundImage: team.theme.imageUrl
                  ? `linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.78) 100%), url("${team.theme.imageUrl}")`
                  : team.theme.background,
                backgroundSize: "cover",
                backgroundPosition: "center",
                color: team.theme.textColor,
                borderColor: team.theme.borderColor,
              }}
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{team.name}</p>
                <p
                  style={{ color: team.theme.mutedTextColor }}
                  className="text-[11px]"
                >
                  {submitted ? "Javob yuborildi" : "O'ylamoqda"}
                </p>
              </div>
              <span className="font-mono text-base font-bold tabular-nums">
                {bellashuv.scores[team.id] || 0}
              </span>
            </div>
          );
        })}
      </div>

      {/* Current Question Card */}
      {currentQuestion && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <span className="text-xs font-medium text-slate-500">
              {currentQuestion.mediaLabel} · {currentQuestion.points} ball
            </span>
            <button
              type="button"
              onClick={() =>
                onSelectSpeakText(
                  `${currentQuestion.title}. ${currentQuestion.prompt}`,
                  `Bellashuv · Savol ${bellashuv.currentIndex + 1}`,
                  true
                )
              }
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>AI o'qib bersin</span>
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <h3 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                {currentQuestion.title}
              </h3>
              <p className="mt-2 text-base leading-relaxed text-slate-700">
                {currentQuestion.prompt}
              </p>
            </div>

            {currentQuestion.mediaKind === "image" &&
              currentQuestion.imageSrc && (
                <ImageQuestionCard
                  src={currentQuestion.imageSrc}
                  alt={currentQuestion.imageAlt || currentQuestion.title}
                  title={currentQuestion.title}
                />
              )}

            {currentQuestion.mediaKind === "audio" &&
              currentQuestion.audioPreset && (
                <AudioQuestionPlayer
                  preset={currentQuestion.audioPreset}
                  title={currentQuestion.audioTitle || currentQuestion.title}
                />
              )}

            {currentQuestion.mediaKind === "video" &&
              currentQuestion.videoScene && (
                <VideoQuestionPlayer
                  scene={currentQuestion.videoScene}
                  title={currentQuestion.videoTitle || currentQuestion.title}
                />
              )}

            {/* Answer Zone */}
            {!bellashuv.revealed && (
              <>
                {!myTeam ? (
                  <p className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-slate-600">
                    Siz hozir tomoshabin sifatida kuzatyapsiz.
                  </p>
                ) : mySubmission ? (
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-900">
                    Jamoangiz javobi qabul qilindi: "{mySubmission.answerText}".
                    Qolgan jamoalar kutilmoqda...
                  </div>
                ) : bellashuv.config.answerMode === "test" ? (
                  <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                    {currentQuestion.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          onSubmitAnswer(myTeam.id, { selectedOption: idx })
                        }
                        className="flex min-h-[54px] items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left text-sm text-slate-800 transition-colors hover:border-blue-600 hover:bg-blue-50/40"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 font-mono text-xs font-bold text-slate-700">
                          {LETTERS[idx]}
                        </span>
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                ) : bellashuv.config.answerMode === "written" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!writtenDraft.trim()) return;
                      onSubmitAnswer(myTeam.id, {
                        answerText: writtenDraft.trim(),
                      });
                    }}
                    className="flex flex-col gap-2 pt-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={writtenDraft}
                      onChange={(e) => setWrittenDraft(e.target.value)}
                      placeholder="Jamoa javobini yozing..."
                      className="min-h-[48px] flex-1 rounded-xl border border-stone-300 bg-stone-50 px-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!writtenDraft.trim()}
                      className="min-h-[48px] rounded-xl bg-blue-700 px-6 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                    >
                      Javobni yuborish
                    </button>
                  </form>
                ) : (
                  <VoiceAnswerInput
                    disabled={false}
                    isSubmitting={false}
                    onSubmitAnswer={(ans) =>
                      onSubmitAnswer(myTeam.id, { answerText: ans })
                    }
                  />
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={onRevealQuestion}
                    className="min-h-[40px] rounded-xl border border-stone-300 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-stone-50"
                  >
                    Javoblarni ochish
                  </button>
                </div>
              </>
            )}

            {/* Revealed Results for this Question */}
            {bellashuv.revealed && (
              <div className="space-y-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    To'g'ri javob:{" "}
                    {currentQuestion.options[currentQuestion.correctIndex]}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {currentQuestion.explanation}
                  </p>
                </div>

                <div className="space-y-2 border-t border-stone-200 pt-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Jamoalar natijasi:
                  </p>
                  {room.teams.map((team) => {
                    const sub = bellashuv.submissions[team.id];
                    return (
                      <div
                        key={team.id}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs border border-stone-200"
                      >
                        <div className="flex items-center gap-2">
                          {sub?.isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500" />
                          )}
                          <span className="font-semibold text-slate-900">
                            {team.name}
                          </span>
                          <span className="text-slate-500">
                            {sub ? `"${sub.answerText}"` : "Javob bermadi"}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          +{sub?.pointsAwarded || 0}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={onNextQuestion}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>
                      {bellashuv.currentIndex + 1 <
                      bellashuv.questionIds.length
                        ? "Keyingi savol"
                        : "Yakuniy natijalar"}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
