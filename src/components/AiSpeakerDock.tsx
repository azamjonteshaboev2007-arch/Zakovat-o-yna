import React from "react";
import {
  Loader2,
  Pause,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SpeakerState, SpeakerVoice } from "../types/game";

interface AiSpeakerDockProps {
  speaker: SpeakerState;
  activePromptText: string;
  activeLabel: string;
  onSpeak: (text: string) => void;
  onStop: () => void;
  onToggleOpen: (open: boolean) => void;
  onToggleAutoRead: () => void;
  onChangeVoice: (voice: SpeakerVoice) => void;
  onChangeRate: (rate: number) => void;
}

const VOICE_OPTIONS: Array<{ id: SpeakerVoice; label: string }> = [
  { id: "Kore", label: "Kore (Ayol)" },
  { id: "Charon", label: "Charon (Erkak)" },
  { id: "Puck", label: "Puck (Jonli)" },
  { id: "Zephyr", label: "Zephyr (Sokin)" },
];

const RATE_OPTIONS = [0.9, 1.0, 1.15];

export const AiSpeakerDock: React.FC<AiSpeakerDockProps> = ({
  speaker,
  activePromptText,
  activeLabel,
  onSpeak,
  onStop,
  onToggleOpen,
  onToggleAutoRead,
  onChangeVoice,
  onChangeRate,
}) => {
  const renderControlsBody = () => (
    <div className="space-y-4">
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
        <p className="text-xs font-medium text-slate-500">{activeLabel}</p>
        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-800">
          {activePromptText}
        </p>
      </div>

      {/* Speaking equalizer indicator when active */}
      {speaker.isPlaying && (
        <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2.5 text-white">
          <span className="text-xs font-medium text-amber-300">
            O'zbek tilida o'qilmoqda...
          </span>
          <div className="flex h-4 items-end gap-1" aria-hidden="true">
            {[45, 90, 60, 100, 50, 80].map((h, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-amber-400 animate-pulse"
                style={{
                  height: `${h}%`,
                  animationDelay: `${i * 90}ms`,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Primary Speak / Stop button */}
      <div className="flex items-center gap-2">
        {speaker.isPlaying ? (
          <button
            type="button"
            onClick={onStop}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Pause className="h-4 w-4" />
            <span>O'qishni to'xtatish</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSpeak(activePromptText)}
            disabled={speaker.isLoading || !activePromptText.trim()}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
          >
            {speaker.isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Ovoz tayyorlanmoqda...</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                <span>Savolni o'qib ber</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Auto-read toggle */}
      <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-3">
        <div>
          <p className="text-sm font-medium text-slate-900">Avtomatik o'qish</p>
          <p className="text-xs text-slate-500">
            Yangi savol ochilganda AI o'zi o'qib beradi
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={speaker.autoRead}
          onClick={onToggleAutoRead}
          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            speaker.autoRead ? "bg-blue-700" : "bg-stone-300"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              speaker.autoRead ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Voice selection */}
      <div className="space-y-2 border-t border-stone-200 pt-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Boshlovchi ovozi</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {VOICE_OPTIONS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onChangeVoice(v.id)}
              className={`min-h-[40px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                speaker.voice === v.id
                  ? "border-blue-700 bg-blue-50 text-blue-800"
                  : "border-stone-200 bg-white text-slate-700 hover:bg-stone-50"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Speed selection */}
      <div className="flex items-center justify-between gap-2 border-t border-stone-200 pt-3">
        <span className="text-xs font-semibold text-slate-700">
          O'qish tezligi
        </span>
        <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-1">
          {RATE_OPTIONS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => onChangeRate(rate)}
              className={`min-h-[32px] rounded-md px-2.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                speaker.playbackRate === rate
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      {speaker.error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {speaker.error}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Corner/Side Panel */}
      <aside
        aria-label="Gemini AI Boshlovchi"
        className="hidden lg:block lg:w-80 lg:shrink-0"
      >
        <div className="sticky top-20 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Gemini AI Boshlovchi
              </h3>
              <p className="text-xs text-slate-500">
                O'zbek tilida savol o'quvchi
              </p>
            </div>
            {speaker.isPlaying ? (
              <Volume2 className="h-5 w-5 text-blue-700" />
            ) : (
              <VolumeX className="h-5 w-5 text-slate-400" />
            )}
          </div>
          {renderControlsBody()}
        </div>
      </aside>

      {/* Mobile Floating Corner Trigger (above bottom nav) */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          aria-label="Gemini AI Boshlovchini ochish"
          className={`fixed right-4 bottom-20 z-30 flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-lg transition-transform active:scale-95 ${
            speaker.isPlaying
              ? "bg-amber-500 text-slate-950"
              : "bg-slate-900 text-white"
          }`}
        >
          {speaker.isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
          <span className="whitespace-nowrap">
            {speaker.isPlaying ? "AI gapirmoqda" : "AI Boshlovchi"}
          </span>
        </button>

        {/* Mobile Bottom Sheet */}
        {speaker.isOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-sm"
            onClick={() => onToggleOpen(false)}
          >
            <div
              className="max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-8 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-stone-300" />
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Gemini AI Boshlovchi
                  </h3>
                  <p className="text-xs text-slate-500">
                    Savolni o'zbek tilida tinglash sozlamalari
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleOpen(false)}
                  aria-label="Yopish"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderControlsBody()}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
