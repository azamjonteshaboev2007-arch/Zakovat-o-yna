import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Users,
  Wifi,
} from "lucide-react";
import type { RoomState, TeamState } from "../types/game";
import { QrInviteCard } from "./QrInviteCard";

interface ActiveRoomSummary {
  pin: string;
  hostName: string;
  teamCount: number;
  participantCount: number;
  bellashuvLocked: boolean;
}

interface LobbyScreenProps {
  room: RoomState | null;
  memberId: string;
  initialPin?: string;
  isConnecting: boolean;
  errorMsg: string | null;
  onCreateRoom: (memberName: string) => void;
  onJoinRoom: (pin: string, memberName: string) => void;
  onJoinTeam: (teamId: string) => void;
  onAddTeam: () => void;
  onRenameTeam: (teamId: string, newName: string) => Promise<void>;
  onStartGame: () => void;
  onOpenBellashuv: () => void;
  onLeaveRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  memberId,
  initialPin = "",
  isConnecting,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
  onJoinTeam,
  onAddTeam,
  onRenameTeam,
  onStartGame,
  onOpenBellashuv,
  onLeaveRoom,
}) => {
  const [entryMode, setEntryMode] = useState<"join" | "create">("join");
  const [memberName, setMemberName] = useState(() => {
    try {
      return window.localStorage.getItem("zakovat_member_name") || "";
    } catch {
      return "";
    }
  });
  const [pinInput, setPinInput] = useState(initialPin);
  const [copiedPin, setCopiedPin] = useState(false);
  const [activeRooms, setActiveRooms] = useState<ActiveRoomSummary[]>([]);

  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [draftTeamName, setDraftTeamName] = useState("");
  const [renamingTeamId, setRenamingTeamId] = useState<string | null>(null);

  useEffect(() => {
    if (room) return;
    let active = true;

    const loadRooms = () => {
      fetch("/api/rooms")
        .then((r) => r.json())
        .then((data: { rooms?: ActiveRoomSummary[] }) => {
          if (active && Array.isArray(data.rooms)) {
            setActiveRooms(data.rooms);
          }
        })
        .catch(() => {
          // Ignore discovery error when offline
        });
    };

    loadRooms();
    const timer = window.setInterval(loadRooms, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [room]);

  const handleMemberNameChange = (value: string) => {
    setMemberName(value);
    try {
      window.localStorage.setItem("zakovat_member_name", value);
    } catch {
      // Ignore storage error
    }
  };

  const handleEntrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = memberName.trim();
    if (!cleanName || isConnecting) return;
    try {
      window.localStorage.setItem("zakovat_member_name", cleanName);
    } catch {
      // Ignore storage error
    }
    if (entryMode === "create") {
      onCreateRoom(cleanName);
    } else {
      if (!pinInput.trim()) return;
      onJoinRoom(pinInput.trim(), cleanName);
    }
  };

  const handleSelectDiscoveredRoom = (summary: ActiveRoomSummary) => {
    if (summary.bellashuvLocked || isConnecting) return;
    setEntryMode("join");
    setPinInput(summary.pin);
    const cleanName = memberName.trim();
    if (cleanName) {
      onJoinRoom(summary.pin, cleanName);
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const shareUrl = `${window.location.origin}?pin=${room.pin}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      setCopiedPin(false);
    }
  };

  const startEditingTeam = (team: TeamState) => {
    setEditingTeamId(team.id);
    setDraftTeamName(team.name);
  };

  const saveTeamName = async (e: React.FormEvent, teamId: string) => {
    e.preventDefault();
    const clean = draftTeamName.trim();
    if (!clean) return;
    setRenamingTeamId(teamId);
    try {
      await onRenameTeam(teamId, clean);
      setEditingTeamId(null);
    } finally {
      setRenamingTeamId(null);
    }
  };

  // Entry screen: Kahoot-style PIN / Create room
  if (!room) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Zakovat o'yna
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Xona kodi bilan ulaning yoki yangi jamoaviy xona oching
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Ulanish usuli"
            className="grid grid-cols-2 rounded-xl bg-stone-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === "join"}
              onClick={() => setEntryMode("join")}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                entryMode === "join"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Xonaga ulanish
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === "create"}
              onClick={() => setEntryMode("create")}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                entryMode === "create"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Yangi xona ochish
            </button>
          </div>

          <form onSubmit={handleEntrySubmit} className="space-y-4">
            {entryMode === "join" && (
              <div>
                <label
                  htmlFor="pin-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Xona kodi (PIN)
                </label>
                <input
                  id="pin-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Masalan: 482910"
                  className="min-h-[52px] w-full rounded-xl border border-stone-300 bg-stone-50 px-4 text-center font-mono text-xl font-bold tracking-widest text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="member-name-input"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Ismingiz
              </label>
              <input
                id="member-name-input"
                type="text"
                maxLength={32}
                value={memberName}
                onChange={(e) => handleMemberNameChange(e.target.value)}
                placeholder="Ismingizni kiriting"
                className="min-h-[50px] w-full rounded-xl border border-stone-300 bg-stone-50 px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={
                isConnecting ||
                !memberName.trim() ||
                (entryMode === "join" && !pinInput.trim())
              }
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Ulanmoqda...</span>
                </>
              ) : (
                <>
                  <span>
                    {entryMode === "create" ? "Xona yaratish" : "Kirish"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {activeRooms.length > 0 && (
            <div className="space-y-2.5 border-t border-stone-200 pt-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Wifi className="h-3.5 w-3.5 text-blue-700" />
                  <span>Faol xonalar (Hotspot)</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {activeRooms.length} ta xona
                </span>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {activeRooms.map((item) => (
                  <button
                    key={item.pin}
                    type="button"
                    disabled={item.bellashuvLocked || isConnecting}
                    onClick={() => handleSelectDiscoveredRoom(item)}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-left transition-colors hover:border-blue-600 hover:bg-blue-50/40 disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tracking-wider text-slate-900 tabular-nums">
                          {item.pin.slice(0, 3)} {item.pin.slice(3)}
                        </span>
                        <span className="truncate text-xs font-medium text-slate-600">
                          · {item.hostName}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {item.teamCount} jamoa · {item.participantCount} ishtirokchi
                      </p>
                    </div>

                    {item.bellashuvLocked ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                        <Lock className="h-3 w-3" />
                        <span>Band</span>
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white">
                        {memberName.trim() ? "Ulanish" : "Tanlash"}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const formattedPin = `${room.pin.slice(0, 3)} ${room.pin.slice(3)}`;
  const myTeam =
    room.teams.find((t) => t.members.some((m) => m.id === memberId)) || null;
  const isBellashuvLocked = room.bellashuv.status === "active";

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* PIN & Room Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Xona kodi (boshqa telefon yoki kompyuterdan ulanish uchun)
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="font-mono text-3xl font-bold tracking-wider text-slate-900 tabular-nums sm:text-4xl">
              {formattedPin}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-stone-100 whitespace-nowrap"
            >
              {copiedPin ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Havola nusxalandi</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Havolani nusxalash</span>
                </>
              )}
            </button>
            <QrInviteCard pin={room.pin} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="min-h-[46px] rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-stone-50 whitespace-nowrap"
          >
            Chiqish
          </button>
          <button
            type="button"
            onClick={onOpenBellashuv}
            className="flex min-h-[46px] items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap"
          >
            <span>Bellashuv</span>
          </button>
          <button
            type="button"
            onClick={onStartGame}
            className="flex min-h-[46px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
          >
            <span>O'yinni boshlash</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {isBellashuvLocked && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Bellashuv hozir davom etmoqda — tugaguncha yangi jamoa yoki a'zo
            qo'shilishi yopiq.
          </span>
        </div>
      )}

      {/* Teams Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Jamoalar ro'yxati
          </h2>
          <p className="text-sm text-slate-600">
            {myTeam
              ? `Siz "${myTeam.name}" jamoasidasiz. Boshqa jamoaga o'ta olmaysiz.`
              : "Jamoaga qo'shiling yoki o'zingiz uchun yangi jamoa oching"}
          </p>
        </div>

        {/* Only players NOT yet in a team can create a new team */}
        {!myTeam && !isBellashuvLocked && (
          <button
            type="button"
            onClick={onAddTeam}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Yangi jamoa ochish</span>
          </button>
        )}
      </div>

      {/* Teams Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {room.teams.map((team) => {
          const isMember = team.members.some((m) => m.id === memberId);
          const isOwner = team.ownerId === memberId;
          const isEditing = editingTeamId === team.id;
          const isSavingThis = renamingTeamId === team.id;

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
                transition:
                  "background 600ms ease, color 400ms ease, border-color 400ms ease",
              }}
              className="flex flex-col justify-between rounded-2xl border p-5 shadow-sm sm:p-6"
            >
              <div className="space-y-4">
                {/* Team Name / Owner-only Editor */}
                <div className="flex items-start justify-between gap-3">
                  {isEditing && isOwner ? (
                    <form
                      onSubmit={(e) => saveTeamName(e, team.id)}
                      className="flex w-full items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={28}
                        autoFocus
                        value={draftTeamName}
                        onChange={(e) => setDraftTeamName(e.target.value)}
                        placeholder="Jamoa nomini yozing..."
                        className="min-h-[44px] flex-1 rounded-xl border border-black/15 bg-white/95 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSavingThis || !draftTeamName.trim()}
                        className="flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        {isSavingThis ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Saqlash"
                        )}
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-2xl font-bold">
                          {team.name}
                        </h3>
                        <p
                          style={{ color: team.theme.mutedTextColor }}
                          className="mt-0.5 text-xs font-medium"
                        >
                          {team.members.length} ta a'zo ·{" "}
                          <span className="font-mono tabular-nums">
                            {team.score} ball
                          </span>
                        </p>
                      </div>

                      {/* Only the team creator (ownerId) can rename this team */}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => startEditingTeam(team)}
                          aria-label="Jamoa nomini tahrirlash"
                          className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-black/10 px-3 py-1.5 text-xs font-semibold backdrop-blur-xs transition-colors hover:bg-black/20 whitespace-nowrap"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Nomini tahrirlash</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Members List */}
                <div className="space-y-2">
                  <div
                    style={{ color: team.theme.mutedTextColor }}
                    className="flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Jamoa a'zolari</span>
                  </div>

                  {team.members.length === 0 ? (
                    <p
                      style={{ color: team.theme.mutedTextColor }}
                      className="text-sm opacity-80"
                    >
                      Hozircha a'zo yo'q
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {team.members.map((m) => (
                        <span
                          key={m.id}
                          className="rounded-lg bg-black/10 px-3 py-1.5 text-xs font-semibold"
                        >
                          {m.name}
                          {m.id === team.ownerId ? " (Yaratuvchi)" : ""}
                          {m.id === memberId ? " · Siz" : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Strict Single-Team Status Footer */}
              <div className="mt-5 border-t border-black/10 pt-3">
                {isMember ? (
                  <p className="text-xs font-semibold">
                    Siz ushbu jamoadasiz
                  </p>
                ) : myTeam ? (
                  <p
                    style={{ color: team.theme.mutedTextColor }}
                    className="flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Boshqa jamoaga qo'shila olmaysiz</span>
                  </p>
                ) : isBellashuvLocked ? (
                  <p
                    style={{ color: team.theme.mutedTextColor }}
                    className="flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Bellashuv tugaguncha yopiq</span>
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJoinTeam(team.id)}
                    className="min-h-[42px] w-full rounded-xl bg-black/15 px-4 py-2 text-xs font-semibold transition-colors hover:bg-black/25"
                  >
                    Ushbu jamoaga qo'shilish
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
