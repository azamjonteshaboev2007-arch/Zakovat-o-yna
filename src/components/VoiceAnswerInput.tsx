import React, { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Send, Square } from "lucide-react";

interface VoiceAnswerInputProps {
  disabled?: boolean;
  isSubmitting: boolean;
  onSubmitAnswer: (answerText: string) => void;
}

export const VoiceAnswerInput: React.FC<VoiceAnswerInputProps> = ({
  disabled = false,
  isSubmitting,
  onSubmitAnswer,
}) => {
  const [textValue, setTextValue] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Brauzeringiz mikrofon orqali yozishni qo'llab-quvvatlamaydi.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setErrorMsg("Ovoz yozuvi juda qisqa. Iltimos, qayta gapiring.");
          return;
        }

        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const base64: string = await new Promise((resolve, reject) => {
            reader.onloadend = () => {
              const result = String(reader.result || "");
              const comma = result.indexOf(",");
              resolve(comma >= 0 ? result.slice(comma + 1) : result);
            };
            reader.onerror = () => reject(new Error("Audioni o'qishda xatolik."));
            reader.readAsDataURL(blob);
          });

          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: mimeType.split(";")[0],
            }),
          });
          const data = (await res.json()) as {
            transcript?: string;
            error?: string;
          };
          if (!res.ok) {
            throw new Error(data.error || "Ovozni aniqlab bo'lmadi.");
          }
          const clean = (data.transcript || "").trim();
          if (!clean) {
            setErrorMsg("Nutq aniqlanmadi. Iltimos, aniqroq gapiring.");
          } else {
            setTextValue(clean);
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : "Ovozni matnga o'girishda xato."
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 29) {
            stopRecording();
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg(
        "Mikrofonga ruxsat berilmadi. Brauzer sozlamasidan mikrofonni yoqing yoki yozma javob bering."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textValue.trim() || disabled || isSubmitting || isTranscribing) return;
    onSubmitAnswer(textValue.trim());
  };

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">
          Yozma yoki og'zaki javob bering
        </span>
        <span className="text-xs text-slate-500">
          Mikrofon orqali aytilgan javob Gemini AI bilan tekshiriladi
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            disabled={disabled || isRecording || isTranscribing}
            placeholder="Javobingizni yozing yoki mikrofonni bosing..."
            className="min-h-[48px] flex-1 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-60"
          />

          <div className="flex items-center gap-2">
            {isRecording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 sm:flex-none whitespace-nowrap shrink-0"
              >
                <Square className="h-4 w-4 fill-current" />
                <span className="font-mono tabular-nums">
                  To'xtatish (00:{String(recordSeconds).padStart(2, "0")})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                disabled={disabled || isTranscribing || isSubmitting}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-stone-100 disabled:opacity-50 sm:flex-none whitespace-nowrap shrink-0"
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <span>Aniqlanmoqda...</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4 text-blue-700" />
                    <span>Og'zaki javob</span>
                  </>
                )}
              </button>
            )}

            <button
              type="submit"
              disabled={
                disabled ||
                !textValue.trim() ||
                isRecording ||
                isTranscribing ||
                isSubmitting
              }
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Tekshirilmoqda</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Yuborish</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {errorMsg && (
        <p className="text-xs font-medium text-red-700" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
