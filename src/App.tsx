import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Brain,
  Grid3X3,
  HelpCircle,
  LayoutGrid,
  Sparkles,
  Swords,
  Trophy,
  WifiOff,
} from "lucide-react";
import { AiSpeakerDock } from "./components/AiSpeakerDock";
import { BellashuvArena } from "./components/BellashuvArena";
import { CrosswordGame } from "./components/CrosswordGame";
import { LobbyScreen } from "./components/LobbyScreen";
import { QuizArena } from "./components/QuizArena";
import {
  MANTIQ_QUESTIONS,
  TOPISHMOQ_QUESTIONS,
  ZAKOVAT_QUESTIONS,
} from "./data/zakovatData";
import type {
  BellashuvConfig,
  GameSection,
  RoomState,
  SpeakerState,
  SpeakerVoice,
} from "./types/game";

const PLAY_SECTIONS: Array<{
  id: Exclude<GameSection, "hub">;
  title: string;
  summary: string;
  modes: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "zakovat",
    title: "Zakovat",
    summary:
      "Rasmli, audioli va videoli savollar. So'rovnoma orqali turlarni tanlab, test yoki og'zaki javob bering.",
    modes: "Testli · Og'zaki · Multimedia",
    icon: Sparkles,
  },
  {
    id: "topishmoqlar",
    title: "Topishmoqlar",
    summary:
      "O'zbek xalq va mantiqiy topishmoqlari. Test yoki yozma va og'zaki usulni tanlang.",
    modes: "Test · Yozma · Og'zaki",
    icon: HelpCircle,
  },
  {
    id: "krosvord",
    title: "Krosvord",
    summary:
      "Tarix, koinot va adabiyot bo'yicha telefon hamda kompyuterda qulay katakli o'yin.",
    modes: "Katakli jadval · 3 ta mavzu",
    icon: Grid3X3,
  },
  {
    id: "mantiqiy",
    title: "Mantiqiy savollar",
    summary:
      "Detektiv, matematik va topqirlik boshqotirmalari batafsil yechim izohi bilan.",
    modes: "Test · Yozma · Og'zaki",
    icon: Brain,
  },
  {
    id: "bellashuv",
    title: "Bellashuv",
    summary:
      "Jamoa jamoaga qarshi jonli musobaqa. Vaqt, savollar soni va javob usulini belgilang.",
    modes: "Jamoaviy · Vaqtli musobaqa",
    icon: Swords,
  },
];

function getOrCreateMemberId(): string {
  const key = "zakovat_member_id";
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const created = `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }
}

export default function App() {
  const memberId = useMemo(() => getOrCreateMemberId(), []);
  const initialPin = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("pin") || "";
  }, []);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [showReconnectBanner, setShowReconnectBanner] = useState(false);

  const [section, setSection] = useState<GameSection>("hub");

  const [activeSpeakText, setActiveSpeakText] = useState(
    "Assalomu alaykum! Zakovat o'yna maydoniga xush kelibsiz. Savolni tinglash uchun tugmani bosing."
  );
  const [activeSpeakLabel, setActiveSpeakLabel] = useState("Zakovat o'yna");

  const [speaker, setSpeaker] = useState<SpeakerState>({
    isOpen: false,
    autoRead: false,
    voice: "Kore",
    playbackRate: 1.0,
    isLoading: false,
    isPlaying: false,
    currentText: "",
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const pendingWsQueueRef = useRef<Record<string, unknown>[]>([]);
  const renameResolverRef = useRef<(() => void) | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsRequestIdRef = useRef(0);

  const myParticipant = useMemo(() => {
    if (!room) return null;
    return room.participants.find((p) => p.id === memberId) || null;
  }, [room, memberId]);

  const activeTeam = useMemo(() => {
    if (!room) return null;
    return (
      room.teams.find((t) => t.members.some((m) => m.id === memberId)) || null
    );
  }, [room, memberId]);

  // Auto-restore active hotspot room session on reload / mobile screen wake
  useEffect(() => {
    let savedPin = "";
    let savedName = "";
    try {
      savedPin = window.localStorage.getItem("zakovat_active_pin") || "";
      savedName = window.localStorage.getItem("zakovat_member_name") || "";
    } catch {
      return;
    }
    if (!savedPin) return;
    if (initialPin && initialPin !== savedPin) return;

    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(savedPin)}`)
      .then(async (res) => {
        if (!res.ok) {
          try {
            window.localStorage.removeItem("zakovat_active_pin");
          } catch {
            // Ignore
          }
          return;
        }
        const data = (await res.json()) as { room?: RoomState };
        if (cancelled || !data.room) return;
        const alreadyParticipant = data.room.participants.some(
          (p) => p.id === memberId
        );
        if (alreadyParticipant) {
          setRoom(data.room);
        } else if (
          savedName.trim() &&
          data.room.bellashuv.status !== "active"
        ) {
          const joinRes = await fetch("/api/rooms/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              pin: savedPin,
              memberName: savedName.trim(),
              memberId,
            }),
          });
          const joinData = (await joinRes.json()) as { room?: RoomState };
          if (!cancelled && joinRes.ok && joinData.room) {
            setRoom(joinData.room);
          }
        }
      })
      .catch(() => {
        // Ignore transient network errors on initial restore
      });

    return () => {
      cancelled = true;
    };
  }, [initialPin, memberId]);

  // Connect WebSocket with automatic hotspot reconnect
  useEffect(() => {
    const activePin = room?.pin;
    if (!activePin) {
      setWsConnected(false);
      pendingWsQueueRef.current = [];
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let disposed = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        attempt = 0;
        setWsConnected(true);
        ws.send(JSON.stringify({ type: "room:subscribe", pin: activePin }));
        const queued = pendingWsQueueRef.current.splice(0);
        for (const item of queued) {
          ws.send(JSON.stringify(item));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            room?: RoomState;
            error?: string;
          };
          if (msg.type === "room:state" && msg.room) {
            setRoomError(null);
            setRoom(msg.room);
            if (renameResolverRef.current) {
              renameResolverRef.current();
              renameResolverRef.current = null;
            }
          } else if (msg.type === "room:error" && msg.error) {
            setRoomError(msg.error);
            if (renameResolverRef.current) {
              renameResolverRef.current();
              renameResolverRef.current = null;
            }
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        setWsConnected(false);
        if (!disposed) {
          const delay = Math.min(4000, 1500 + attempt * 750);
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [room?.pin]);

  // HTTP fallback sync while WebSocket is reconnecting over mobile hotspot
  useEffect(() => {
    const activePin = room?.pin;
    if (!activePin || wsConnected) return;

    const timer = window.setInterval(() => {
      fetch(`/api/rooms/${encodeURIComponent(activePin)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { room?: RoomState } | null) => {
          if (data?.room) {
            setRoom(data.room);
          }
        })
        .catch(() => {
          // Ignore transient polling failure
        });
    }, 3000);

    return () => window.clearInterval(timer);
  }, [room?.pin, wsConnected]);

  // Delay reconnect banner by 1500ms so initial WS handshake never flashes
  useEffect(() => {
    if (!room?.pin || wsConnected) {
      setShowReconnectBanner(false);
      return;
    }
    const timer = window.setTimeout(() => setShowReconnectBanner(true), 1500);
    return () => window.clearTimeout(timer);
  }, [room?.pin, wsConnected]);

  // Sync room immediately when mobile screen wakes up or hotspot network returns
  useEffect(() => {
    const activePin = room?.pin;
    if (!activePin) return;

    const handleWakeSync = () => {
      if (document.visibilityState === "hidden") return;
      fetch(`/api/rooms/${encodeURIComponent(activePin)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { room?: RoomState } | null) => {
          if (data?.room) setRoom(data.room);
        })
        .catch(() => {
          // Ignore transient error
        });
    };

    document.addEventListener("visibilitychange", handleWakeSync);
    window.addEventListener("online", handleWakeSync);
    return () => {
      document.removeEventListener("visibilitychange", handleWakeSync);
      window.removeEventListener("online", handleWakeSync);
    };
  }, [room?.pin]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    } else {
      pendingWsQueueRef.current.push(payload);
    }
  }, []);

  const handleCreateRoom = async (memberName: string) => {
    setIsConnecting(true);
    setRoomError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberName, memberId }),
      });
      const data = (await res.json()) as { room?: RoomState; error?: string };
      if (!res.ok || !data.room) {
        throw new Error(data.error || "Xona yaratib bo'lmadi.");
      }
      try {
        window.localStorage.setItem("zakovat_member_name", memberName);
        window.localStorage.setItem("zakovat_active_pin", data.room.pin);
      } catch {
        // Ignore storage errors
      }
      setRoom(data.room);
      setSection("hub");
    } catch (err) {
      setRoomError(
        err instanceof Error ? err.message : "Xona yaratishda xatolik."
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleJoinRoom = async (pin: string, memberName: string) => {
    setIsConnecting(true);
    setRoomError(null);
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, memberName, memberId }),
      });
      const data = (await res.json()) as { room?: RoomState; error?: string };
      if (!res.ok || !data.room) {
        throw new Error(data.error || "Xonaga ulanib bo'lmadi.");
      }
      try {
        window.localStorage.setItem("zakovat_member_name", memberName);
        window.localStorage.setItem("zakovat_active_pin", data.room.pin);
      } catch {
        // Ignore storage errors
      }
      setRoom(data.room);
      setSection("hub");
    } catch (err) {
      setRoomError(
        err instanceof Error ? err.message : "Xonaga ulanishda xatolik."
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const handleJoinTeam = (teamId: string) => {
    if (!room) return;
    const myName = myParticipant?.name || "O'yinchi";
    sendWs({
      type: "team:join",
      pin: room.pin,
      teamId,
      memberId,
      memberName: myName,
    });
  };

  const handleAddTeam = () => {
    if (!room) return;
    const myName = myParticipant?.name || "O'yinchi";
    sendWs({
      type: "team:add",
      pin: room.pin,
      memberId,
      memberName: myName,
    });
  };

  const handleRenameTeam = (teamId: string, newName: string) => {
    if (!room) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const timeout = window.setTimeout(() => {
        if (renameResolverRef.current) {
          renameResolverRef.current = null;
          resolve();
        }
      }, 6000);
      renameResolverRef.current = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      sendWs({
        type: "team:rename",
        pin: room.pin,
        teamId,
        teamName: newName,
        memberId,
      });
    });
  };

  const handleStartGame = () => {
    if (!room) return;
    setSection("hub");
    sendWs({ type: "room:start", pin: room.pin });
  };

  const handleOpenBellashuvFromLobby = () => {
    if (!room) return;
    setSection("bellashuv");
    sendWs({ type: "room:start", pin: room.pin });
  };

  const handleBackToLobby = () => {
    if (!room) return;
    stopSpeaking();
    sendWs({ type: "room:lobby", pin: room.pin });
  };

  const handleLeaveRoom = () => {
    stopSpeaking();
    try {
      window.localStorage.removeItem("zakovat_active_pin");
    } catch {
      // Ignore storage error
    }
    setRoom(null);
    setRoomError(null);
    setSection("hub");
  };

  const stopSpeaking = useCallback(() => {
    ttsRequestIdRef.current += 1;
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.currentTime = 0;
      ttsAudioRef.current = null;
    }
    setSpeaker((prev) => ({
      ...prev,
      isLoading: false,
      isPlaying: false,
    }));
  }, []);

  const speakText = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;

      stopSpeaking();
      const reqId = ++ttsRequestIdRef.current;

      setSpeaker((prev) => ({
        ...prev,
        isLoading: true,
        isPlaying: false,
        currentText: clean,
        error: null,
      }));

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: clean,
            voiceName: speaker.voice,
          }),
        });
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        if (reqId !== ttsRequestIdRef.current) return;

        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "Ovozli o'qishda xatolik yuz berdi.");
        }

        const audio = new Audio(
          `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
        );
        audio.playbackRate = speaker.playbackRate;
        ttsAudioRef.current = audio;

        audio.onended = () => {
          if (reqId === ttsRequestIdRef.current) {
            setSpeaker((prev) => ({ ...prev, isPlaying: false }));
          }
        };
        audio.onerror = () => {
          if (reqId === ttsRequestIdRef.current) {
            setSpeaker((prev) => ({
              ...prev,
              isLoading: false,
              isPlaying: false,
              error: "Audio ijro etishda xatolik yuz berdi.",
            }));
          }
        };

        await audio.play();
        if (reqId === ttsRequestIdRef.current) {
          setSpeaker((prev) => ({
            ...prev,
            isLoading: false,
            isPlaying: true,
          }));
        }
      } catch (err) {
        if (reqId !== ttsRequestIdRef.current) return;
        setSpeaker((prev) => ({
          ...prev,
          isLoading: false,
          isPlaying: false,
          error:
            err instanceof Error
              ? err.message
              : "Gemini AI ovozini yuklab bo'lmadi.",
        }));
      }
    },
    [speaker.voice, speaker.playbackRate, stopSpeaking]
  );

  useEffect(() => {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.playbackRate = speaker.playbackRate;
    }
  }, [speaker.playbackRate]);

  const handleSpeakRequest = useCallback(
    (text: string, label: string, immediateSpeak = false) => {
      setActiveSpeakText(text);
      setActiveSpeakLabel(label);
      if (immediateSpeak || speaker.autoRead) {
        speakText(text);
      }
    },
    [speaker.autoRead, speakText]
  );

  const handleScoreEarned = useCallback(
    (points: number) => {
      if (!room || !activeTeam) return;
      sendWs({
        type: "team:score",
        pin: room.pin,
        teamId: activeTeam.id,
        points,
      });
    },
    [room, activeTeam, sendWs]
  );

  const navigateSection = (target: GameSection) => {
    stopSpeaking();
    setSection(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Phase 1: Kahoot-style Entry & Team Lobby Screen
  if (!room || room.phase === "lobby") {
    return (
      <div className="min-h-screen bg-[#f5f4ef] text-slate-900">
        <LobbyScreen
          room={room}
          memberId={memberId}
          initialPin={initialPin}
          isConnecting={isConnecting}
          errorMsg={roomError}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onJoinTeam={handleJoinTeam}
          onAddTeam={handleAddTeam}
          onRenameTeam={handleRenameTeam}
          onStartGame={handleStartGame}
          onOpenBellashuv={handleOpenBellashuvFromLobby}
          onLeaveRoom={handleLeaveRoom}
        />
      </div>
    );
  }

  // Phase 2: Zakovat o'ynash oynasi with unnumbered sections + Bellashuv
  return (
    <div className="min-h-screen bg-[#f5f4ef] text-slate-900 pb-20 lg:pb-12">
      {/* Top Bar Contract: 3 zones without any 1-2-3-4 numbering */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#f5f4ef]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
          <button
            type="button"
            onClick={() => navigateSection("hub")}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-xl"
          >
            Zakovat o'yna
          </button>

          <nav
            aria-label="Bo'limlar"
            className="hidden md:flex items-center gap-5 text-sm font-medium"
          >
            {PLAY_SECTIONS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateSection(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-b-2 border-blue-700 font-semibold text-blue-800"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.title}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0"
            >
              Jamoalar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        {showReconnectBanner && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Hotspot aloqasi qayta tiklanmoqda... Ma'lumotlar avtomatik
              sinxronlanadi.
            </span>
          </div>
        )}

        {roomError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {roomError}
          </div>
        )}

        {section === "hub" ? (
          <div className="space-y-6">
            {/* Active Team Banner */}
            {activeTeam && (
              <div
                style={{
                  backgroundColor: "#0f172a",
                  backgroundImage: activeTeam.theme.imageUrl
                    ? `linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.78) 100%), url("${activeTeam.theme.imageUrl}")`
                    : activeTeam.theme.background,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  color: activeTeam.theme.textColor,
                  borderColor: activeTeam.theme.borderColor,
                }}
                className="flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-sm sm:flex-row sm:items-center sm:p-6"
              >
                <div>
                  <p
                    style={{ color: activeTeam.theme.mutedTextColor }}
                    className="text-xs font-medium"
                  >
                    Sizning jamoangiz · Xona {room.pin}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                    {activeTeam.name}
                  </h1>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-black/15 px-4 py-2.5 backdrop-blur-xs">
                    <p
                      style={{ color: activeTeam.theme.mutedTextColor }}
                      className="text-[11px] font-medium"
                    >
                      Jamoa balli
                    </p>
                    <p className="font-mono text-2xl font-bold tabular-nums">
                      {activeTeam.score}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Main Sections Grid (Zakovat, Topishmoqlar, Krosvord, Mantiqiy savollar, Bellashuv) */}
            <section aria-label="O'yin bo'limlari" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-slate-900 sm:text-2xl">
                  Bo'limni tanlang
                </h2>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  <span>
                    Jamoalar:{" "}
                    {room.teams.map((t) => `${t.name} (${t.score})`).join(" · ")}
                  </span>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {PLAY_SECTIONS.map((card) => {
                  const Icon = card.icon;
                  const isBellashuv = card.id === "bellashuv";
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => navigateSection(card.id)}
                      className={`group flex flex-col justify-between rounded-2xl border p-6 text-left transition-all hover:shadow-sm ${
                        isBellashuv
                          ? "border-amber-300 bg-amber-50/70 hover:border-amber-500 sm:col-span-2 lg:col-span-1"
                          : "border-stone-200 bg-white hover:border-blue-600"
                      }`}
                    >
                      <div>
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                            isBellashuv
                              ? "bg-amber-500 text-slate-950"
                              : "bg-stone-100 text-slate-800 group-hover:bg-blue-50 group-hover:text-blue-700"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="mt-4 font-display text-xl font-bold text-slate-900 group-hover:text-blue-800">
                          {card.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">
                          {card.summary}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-black/5 pt-3 text-xs font-medium text-slate-500">
                        <span>{card.modes}</span>
                        <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-700" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              {section === "zakovat" && (
                <QuizArena
                  section="zakovat"
                  sectionTitle="Zakovat"
                  sectionSubtitle="Savol turlari va javob usulini so'rovnomada tanlang."
                  initialQuestions={ZAKOVAT_QUESTIONS}
                  showMediaFilters={true}
                  onSelectSpeakText={(text, label, immediate) =>
                    handleSpeakRequest(text, label, Boolean(immediate))
                  }
                  onScoreEarned={handleScoreEarned}
                />
              )}

              {section === "topishmoqlar" && (
                <QuizArena
                  section="topishmoqlar"
                  sectionTitle="Topishmoqlar"
                  sectionSubtitle="O'zbek xalq va mantiqiy topishmoqlari. Test yoki yozma va og'zaki usulni tanlang."
                  initialQuestions={TOPISHMOQ_QUESTIONS}
                  showMediaFilters={false}
                  onSelectSpeakText={(text, label, immediate) =>
                    handleSpeakRequest(text, label, Boolean(immediate))
                  }
                  onScoreEarned={handleScoreEarned}
                />
              )}

              {section === "krosvord" && (
                <CrosswordGame
                  onSelectSpeakText={(text, label, immediate) =>
                    handleSpeakRequest(text, label, Boolean(immediate))
                  }
                  onScoreEarned={handleScoreEarned}
                />
              )}

              {section === "mantiqiy" && (
                <QuizArena
                  section="mantiqiy"
                  sectionTitle="Mantiqiy savollar"
                  sectionSubtitle="Detektiv, matematik va topqirlik masalalari — javob usulini tanlang."
                  initialQuestions={MANTIQ_QUESTIONS}
                  showMediaFilters={false}
                  onSelectSpeakText={(text, label, immediate) =>
                    handleSpeakRequest(text, label, Boolean(immediate))
                  }
                  onScoreEarned={handleScoreEarned}
                />
              )}

              {section === "bellashuv" && (
                <BellashuvArena
                  room={room}
                  memberId={memberId}
                  onJoinTeam={handleJoinTeam}
                  onAddTeam={handleAddTeam}
                  onStartBellashuv={(config: BellashuvConfig) =>
                    sendWs({ type: "bellashuv:start", pin: room.pin, config })
                  }
                  onSubmitAnswer={(teamId, payload) =>
                    sendWs({
                      type: "bellashuv:answer",
                      pin: room.pin,
                      teamId,
                      memberId,
                      ...payload,
                    })
                  }
                  onRevealQuestion={() =>
                    sendWs({ type: "bellashuv:reveal", pin: room.pin })
                  }
                  onNextQuestion={() =>
                    sendWs({ type: "bellashuv:next", pin: room.pin })
                  }
                  onResetBellashuv={() =>
                    sendWs({ type: "bellashuv:reset", pin: room.pin })
                  }
                  onSelectSpeakText={(text, label, immediate) =>
                    handleSpeakRequest(text, label, Boolean(immediate))
                  }
                />
              )}
            </div>

            <AiSpeakerDock
              speaker={speaker}
              activePromptText={activeSpeakText}
              activeLabel={activeSpeakLabel}
              onSpeak={speakText}
              onStop={stopSpeaking}
              onToggleOpen={(open) =>
                setSpeaker((p) => ({ ...p, isOpen: open }))
              }
              onToggleAutoRead={() =>
                setSpeaker((p) => ({ ...p, autoRead: !p.autoRead }))
              }
              onChangeVoice={(voice: SpeakerVoice) =>
                setSpeaker((p) => ({ ...p, voice }))
              }
              onChangeRate={(playbackRate: number) =>
                setSpeaker((p) => ({ ...p, playbackRate }))
              }
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobil menyu"
        className="fixed right-0 bottom-0 left-0 z-30 grid h-16 grid-cols-6 border-t border-stone-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {[
          { id: "hub" as const, label: "Bo'lim", icon: LayoutGrid },
          { id: "zakovat" as const, label: "Zakovat", icon: Sparkles },
          { id: "topishmoqlar" as const, label: "Topishmoq", icon: HelpCircle },
          { id: "krosvord" as const, label: "Krosvord", icon: Grid3X3 },
          { id: "mantiqiy" as const, label: "Mantiq", icon: Brain },
          { id: "bellashuv" as const, label: "Bellashuv", icon: Swords },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateSection(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight ${
                active ? "text-blue-700" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[56px]">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
