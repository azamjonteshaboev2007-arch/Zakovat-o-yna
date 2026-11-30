import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageOff,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import type { AudioPresetId, VideoSceneId } from "../types/game";
import { createPresetAudioUrl } from "../utils/audioSynth";

interface ImageQuestionCardProps {
  src: string;
  alt: string;
  title: string;
}

export const ImageQuestionCard: React.FC<ImageQuestionCardProps> = ({
  src,
  alt,
  title,
}) => {
  const [hasError, setHasError] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  return (
    <>
      <div className="relative overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
        {hasError ? (
          <div className="flex h-56 w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-center text-stone-200">
            <ImageOff className="h-8 w-8 text-amber-400" />
            <p className="text-sm font-medium">{title}</p>
            <p className="text-xs text-stone-400">
              Rasmni yuklab bo'lmadi
            </p>
          </div>
        ) : (
          <div className="group relative aspect-[4/3] max-h-80 w-full overflow-hidden bg-slate-900">
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setHasError(true)}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label="Rasmni kattalashtirish"
              className="absolute right-3 bottom-3 flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-900"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Kattalashtirish</span>
            </button>
          </div>
        )}
      </div>

      {zoomed && !hasError && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-stone-700 bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Yopish"
              className="absolute top-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-950/80 text-white hover:bg-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              className="max-h-[85vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
};

interface AudioQuestionPlayerProps {
  preset: AudioPresetId;
  title: string;
}

export const AudioQuestionPlayer: React.FC<AudioQuestionPlayerProps> = ({
  preset,
  title,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioUrl = useMemo(() => createPresetAudioUrl(preset), [preset]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    return () => {
      URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play().catch(() => setIsPlaying(false));
      setIsPlaying(true);
    }
  };

  const handleReplay = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch(() => setIsPlaying(false));
    setIsPlaying(true);
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec)) return "00:00";
    const s = Math.floor(sec);
    return `00:${String(s).padStart(2, "0")}`;
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="rounded-xl border border-stone-200 bg-slate-900 p-4 text-white sm:p-5">
      <audio
        ref={audioRef}
        src={audioUrl}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 5)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "To'xtatish" : "Audioni tinglash"}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950 transition-transform active:scale-95 hover:bg-amber-400"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5" />
            )}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-300">
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Audio topshiriq</span>
            </div>
            <p className="truncate text-sm font-semibold text-white">{title}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReplay}
          aria-label="Qayta tinglash"
          className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Boshidan</span>
        </button>
      </div>

      {/* Equalizer bars + progress track */}
      <div className="mt-4 space-y-2">
        <div className="flex h-9 items-end gap-1" aria-hidden="true">
          {Array.from({ length: 28 }).map((_, idx) => {
            const threshold = (idx / 28) * 100;
            const active = threshold <= progress;
            const baseHeight = 25 + ((idx * 17) % 65);
            const heightPct = isPlaying
              ? Math.max(20, (baseHeight + ((Math.floor(currentTime * 12) + idx * 7) % 35)) % 100)
              : baseHeight * 0.65;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-sm transition-colors duration-150 ${
                  active ? "bg-amber-400" : "bg-slate-700"
                }`}
                style={{ height: `${heightPct}%` }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={duration || 5}
            step={0.1}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (audioRef.current) {
                audioRef.current.currentTime = val;
              }
              setCurrentTime(val);
            }}
            aria-label="Audio vaqt chizig'i"
            className="h-1.5 w-full cursor-pointer accent-amber-400"
          />
          <span className="shrink-0 font-mono text-xs text-slate-300 tabular-nums">
            {formatTime(currentTime)} / {formatTime(duration || 5)}
          </span>
        </div>
      </div>
    </div>
  );
};

interface VideoQuestionPlayerProps {
  scene: VideoSceneId;
  title: string;
}

const SCENE_DURATION = 12;

export const VideoQuestionPlayer: React.FC<VideoQuestionPlayerProps> = ({
  scene,
  title,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(0);
    setIsPlaying(true);
  }, [scene]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const p = (tSec % SCENE_DURATION) / SCENE_DURATION;

      // Clear background
      ctx.fillStyle = "#0B1324";
      ctx.fillRect(0, 0, w, h);

      if (scene === "solar_eclipse") {
        // Starfield
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        for (let i = 0; i < 40; i++) {
          const sx = ((i * 97) % w);
          const sy = ((i * 53) % h);
          ctx.fillRect(sx, sy, 2, 2);
        }

        // Sun on left
        const sunX = 110;
        const sunY = h / 2;
        const grad = ctx.createRadialGradient(sunX, sunY, 15, sunX, sunY, 75);
        grad.addColorStop(0, "#FEF08A");
        grad.addColorStop(0.5, "#F59E0B");
        grad.addColorStop(1, "rgba(245,158,11,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 75, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#FBBF24";
        ctx.beginPath();
        ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
        ctx.fill();

        // Earth on right
        const earthX = w - 105;
        const earthY = h / 2;
        ctx.fillStyle = "#1D4ED8";
        ctx.beginPath();
        ctx.arc(earthX, earthY, 46, 0, Math.PI * 2);
        ctx.fill();

        // Continents accent
        ctx.fillStyle = "#10B981";
        ctx.beginPath();
        ctx.arc(earthX - 10, earthY - 12, 16, 0, Math.PI * 2);
        ctx.arc(earthX + 14, earthY + 10, 12, 0, Math.PI * 2);
        ctx.fill();

        // Moon moving between Sun and Earth
        const moonX = w * 0.48;
        const moonY = h / 2 + Math.sin(p * Math.PI * 2 - Math.PI / 2) * 85;
        const aligned = Math.abs(moonY - h / 2) < 28;

        // Shadow cone when aligned
        if (aligned) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
          ctx.beginPath();
          ctx.moveTo(moonX, moonY - 18);
          ctx.lineTo(earthX, earthY - 10);
          ctx.lineTo(earthX, earthY + 10);
          ctx.lineTo(moonX, moonY + 18);
          ctx.closePath();
          ctx.fill();
        }

        // Orbit arc
        ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(moonX, 30);
        ctx.lineTo(moonX, h - 30);
        ctx.stroke();
        ctx.setLineDash([]);

        // Moon
        ctx.fillStyle = "#CBD5E1";
        ctx.beginPath();
        ctx.arc(moonX, moonY, 18, 0, Math.PI * 2);
        ctx.fill();

        // Labels
        ctx.fillStyle = "#E2E8F0";
        ctx.font = "600 13px Plus Jakarta Sans, sans-serif";
        ctx.fillText("Quyosh", sunX - 24, sunY + 68);
        ctx.fillText("Oy", moonX - 8, moonY - 26);
        ctx.fillText("Yer", earthX - 10, earthY + 68);
      } else if (scene === "silk_road_map") {
        // Stylized parchment grid on dark navy
        ctx.strokeStyle = "rgba(217, 119, 6, 0.14)";
        ctx.lineWidth = 1;
        for (let gx = 40; gx < w; gx += 60) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 40; gy < h; gy += 60) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        const points = [
          { x: 520, y: 175, label: "Chanan (Xitoy)" },
          { x: 370, y: 140, label: "Farg'ona" },
          { x: 280, y: 155, label: "Samarqand" },
          { x: 220, y: 165, label: "Buxoro" },
          { x: 110, y: 120, label: "O'rta Yer dengizi" },
        ];

        // Full route dashed
        ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated route progress
        const totalSegs = points.length - 1;
        const progressSeg = p * totalSegs;
        const currSeg = Math.min(totalSegs - 1, Math.floor(progressSeg));
        const segT = progressSeg - currSeg;

        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i <= currSeg; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        const curX =
          points[currSeg].x +
          (points[currSeg + 1].x - points[currSeg].x) * segT;
        const curY =
          points[currSeg].y +
          (points[currSeg + 1].y - points[currSeg].y) * segT;
        ctx.lineTo(curX, curY);
        ctx.stroke();

        // City markers
        points.forEach((pt) => {
          ctx.fillStyle = "#1E293B";
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#F8FAFC";
          ctx.font = "600 12px Plus Jakarta Sans, sans-serif";
          ctx.fillText(pt.label, pt.x - 32, pt.y - 14);
        });

        // Moving caravan dot
        ctx.fillStyle = "#38BDF8";
        ctx.beginPath();
        ctx.arc(curX, curY, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (scene === "pendulum_wave") {
        // Top support bar
        ctx.fillStyle = "#475569";
        ctx.fillRect(60, 26, w - 120, 8);

        const count = 9;
        for (let i = 0; i < count; i++) {
          const anchorX = 95 + i * ((w - 190) / (count - 1));
          const anchorY = 34;
          const length = 95 + i * 16;
          const freq = 0.65 + (count - i) * 0.08;
          const angle = Math.sin(tSec * Math.PI * freq) * 0.42;

          const bobX = anchorX + Math.sin(angle) * length;
          const bobY = anchorY + Math.cos(angle) * length;

          ctx.strokeStyle = "rgba(226, 232, 240, 0.6)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(anchorX, anchorY);
          ctx.lineTo(bobX, bobY);
          ctx.stroke();

          ctx.fillStyle = i % 2 === 0 ? "#F59E0B" : "#38BDF8";
          ctx.beginPath();
          ctx.arc(bobX, bobY, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // fibonacci_spiral
        const scale = 11;
        const boxes = [
          { x: 0, y: 0, s: 1, label: "1" },
          { x: 1, y: 0, s: 1, label: "1" },
          { x: 0, y: 1, s: 2, label: "2" },
          { x: -3, y: 0, s: 3, label: "3" },
          { x: -3, y: -5, s: 5, label: "5" },
          { x: 2, y: -5, s: 8, label: "8" },
        ];
        const originX = w * 0.45;
        const originY = h * 0.56;
        const visibleCount = Math.max(1, Math.ceil(p * (boxes.length + 1)));

        boxes.slice(0, visibleCount).forEach((b, idx) => {
          const bx = originX + b.x * scale;
          const by = originY + b.y * scale;
          const bs = b.s * scale;

          ctx.fillStyle =
            idx % 2 === 0
              ? "rgba(29, 78, 216, 0.28)"
              : "rgba(245, 158, 11, 0.22)";
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 2;
          ctx.fillRect(bx, by, bs, bs);
          ctx.strokeRect(bx, by, bs, bs);

          ctx.fillStyle = "#F8FAFC";
          ctx.font = "600 13px JetBrains Mono, monospace";
          ctx.fillText(b.label, bx + bs / 2 - 5, by + bs / 2 + 5);
        });

        // Golden spiral approximation overlay
        if (visibleCount >= 2) {
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 3;
          ctx.beginPath();
          const maxAngle = Math.min(Math.PI * 3.1, p * Math.PI * 3.5);
          for (let a = 0; a <= maxAngle; a += 0.08) {
            const r = 4 * Math.exp(0.306 * a);
            const sx = originX + Math.cos(a) * r;
            const sy = originY + Math.sin(a) * r;
            if (a === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      }
    };

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (isPlaying) {
        setElapsed((prev) => {
          const next = (prev + dt) % SCENE_DURATION;
          drawFrame(next);
          return next;
        });
      } else {
        drawFrame(elapsed);
      }
      rafId = requestAnimationFrame(tick);
    };

    drawFrame(elapsed);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [scene, isPlaying, elapsed]);

  const formatTime = (sec: number) => `00:${String(Math.floor(sec)).padStart(2, "0")}`;

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-slate-950">
      <div className="relative aspect-video w-full bg-slate-950">
        <canvas
          ref={canvasRef}
          width={640}
          height={320}
          className="h-full w-full object-contain"
        />
        <div className="pointer-events-none absolute top-3 left-3 rounded-md bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-stone-200 backdrop-blur-sm">
          {title}
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-800 bg-slate-900 px-3 py-2.5 text-white sm:px-4">
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? "Videoni to'xtatish" : "Videoni ijro etish"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-slate-950 transition-colors hover:bg-amber-400"
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4 translate-x-0.5" />
          )}
        </button>

        <input
          type="range"
          min={0}
          max={SCENE_DURATION}
          step={0.1}
          value={elapsed}
          onChange={(e) => setElapsed(Number(e.target.value))}
          aria-label="Video vaqt chizig'i"
          className="h-1.5 w-full cursor-pointer accent-amber-400"
        />

        <span className="shrink-0 font-mono text-xs text-slate-300 tabular-nums">
          {formatTime(elapsed)} / 00:{SCENE_DURATION}
        </span>

        <button
          type="button"
          onClick={() => {
            setElapsed(0);
            setIsPlaying(true);
          }}
          aria-label="Videoni boshidan ko'rish"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
