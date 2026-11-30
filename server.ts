import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Type } from "@google/genai";
import {
  MANTIQ_QUESTIONS,
  TOPISHMOQ_QUESTIONS,
  ZAKOVAT_QUESTIONS,
} from "./src/data/zakovatData.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface TeamTheme {
  background: string;
  imageUrl?: string;
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
}

interface TeamMember {
  id: string;
  name: string;
}

interface TeamState {
  id: string;
  name: string;
  ownerId: string | null;
  isRenamed: boolean;
  members: TeamMember[];
  score: number;
  theme: TeamTheme;
}

interface BellashuvConfig {
  secondsPerQuestion: number;
  questionCount: number;
  answerMode: "test" | "written" | "oral";
}

interface BellashuvSubmission {
  teamId: string;
  teamName: string;
  answerText: string;
  selectedOption: number | null;
  isCorrect: boolean;
  pointsAwarded: number;
  feedbackUz: string;
}

interface BellashuvState {
  status: "waiting" | "active" | "finished";
  locked: boolean;
  config: BellashuvConfig;
  questionIds: string[];
  currentIndex: number;
  questionEndsAt: number | null;
  revealed: boolean;
  submissions: Record<string, BellashuvSubmission>;
  scores: Record<string, number>;
}

interface RoomState {
  pin: string;
  phase: "lobby" | "playing";
  hostMemberId: string;
  participants: TeamMember[];
  teams: TeamState[];
  bellashuv: BellashuvState;
}

const ALL_BELLASHUV_POOL = [
  ...ZAKOVAT_QUESTIONS,
  ...TOPISHMOQ_QUESTIONS,
  ...MANTIQ_QUESTIONS,
];

const DEFAULT_TEAM_THEME: TeamTheme = {
  background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
  textColor: "#0f172a",
  mutedTextColor: "#475569",
  borderColor: "#e2e8f0",
};

const rooms = new Map<string, RoomState>();
const roomSockets = new Map<string, Set<WebSocket>>();
const roomTimers = new Map<string, NodeJS.Timeout>();

function generatePin(): string {
  let pin = "";
  do {
    pin = String(Math.floor(100000 + Math.random() * 900000));
  } while (rooms.has(pin));
  return pin;
}

function createInitialBellashuv(): BellashuvState {
  return {
    status: "waiting",
    locked: false,
    config: {
      secondsPerQuestion: 30,
      questionCount: 5,
      answerMode: "test",
    },
    questionIds: [],
    currentIndex: 0,
    questionEndsAt: null,
    revealed: false,
    submissions: {},
    scores: {},
  };
}

function clearRoomTimer(pin: string) {
  const existing = roomTimers.get(pin);
  if (existing) {
    clearTimeout(existing);
    roomTimers.delete(pin);
  }
}

function scheduleQuestionTimer(pin: string) {
  clearRoomTimer(pin);
  const room = rooms.get(pin);
  if (!room || room.bellashuv.status !== "active" || room.bellashuv.revealed) {
    return;
  }
  const ms = Math.max(1000, room.bellashuv.config.secondsPerQuestion * 1000);
  room.bellashuv.questionEndsAt = Date.now() + ms;

  const timer = setTimeout(() => {
    const r = rooms.get(pin);
    if (!r || r.bellashuv.status !== "active") return;
    r.bellashuv.revealed = true;
    r.bellashuv.questionEndsAt = null;
    broadcastRoom(pin);
  }, ms);

  roomTimers.set(pin, timer);
}

function broadcastRoom(pin: string) {
  const room = rooms.get(pin);
  const clients = roomSockets.get(pin);
  if (!room || !clients) return;
  const payload = JSON.stringify({ type: "room:state", room });
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function sendSocketError(ws: WebSocket, error: string) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "room:error", error }));
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY muhit o'zgaruvchisi topilmadi.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function sanitizeSvgToDataUrl(rawSvg: string): string | undefined {
  const trimmed = rawSvg.trim();
  if (!trimmed.startsWith("<svg") || !trimmed.includes("</svg>")) {
    return undefined;
  }
  const safe = trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript:/gi, "");
  const base64 = Buffer.from(safe, "utf8").toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

async function generateTeamTheme(teamName: string): Promise<TeamTheme> {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Jamoa nomi: "${teamName}".
Shu jamoa nomining ma'nosi, tasavvuri va ruhiga mos badiiy fon rasmi (SVG illyustratsiya) va ranglar yarating.
Qoidalar:
1. svgMarkup maydoni to'liq <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice">...</svg> ko'rinishida bo'lsin.
2. SVG ichida matn (<text>) BO'LMASIN — faqat jamoa nomiga mos boy badiiy fon, <defs><linearGradient>/<radialGradient>, tog'lar, yulduzlar, to'lqinlar, qush silueti, alanga, me'moriy gumbazlar yoki geometrik naqshlar kabi chiroyli qatlamli shakllar (<path>, <circle>, <polygon>, <rect>) bo'lsin.
3. Fon boy va estetik bo'lsin, matn o'qilishi uchun o'rtacha to'q ranglar ishlatilsin.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            background: {
              type: Type.STRING,
              description:
                "Zaxira CSS linear-gradient(...) string, masalan: linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%)",
            },
            svgMarkup: {
              type: Type.STRING,
              description:
                "To'liq valid <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450' preserveAspectRatio='xMidYMid slice'>...</svg> kodi",
            },
            borderColor: {
              type: Type.STRING,
              description: "Karta hoshiyasi rangi hex yoki rgba formatda",
            },
          },
          required: ["background", "svgMarkup", "borderColor"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      background?: string;
      svgMarkup?: string;
      borderColor?: string;
    };
    const imageUrl = parsed.svgMarkup
      ? sanitizeSvgToDataUrl(parsed.svgMarkup)
      : undefined;

    if (parsed.background || imageUrl) {
      return {
        background:
          parsed.background ||
          "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)",
        imageUrl,
        textColor: "#ffffff",
        mutedTextColor: "rgba(255,255,255,0.82)",
        borderColor: parsed.borderColor || "rgba(255,255,255,0.22)",
      };
    }
  } catch (err) {
    console.error("[generateTeamTheme] error:", err);
  }

  return {
    background: "linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)",
    textColor: "#ffffff",
    mutedTextColor: "rgba(255,255,255,0.78)",
    borderColor: "rgba(147,197,253,0.35)",
  };
}

async function evaluateOpenAnswer(
  question: string,
  expectedAnswers: string[],
  userAnswer: string,
  explanation?: string
): Promise<{ isCorrect: boolean; feedbackUz: string }> {
  const ai = getAiClient();
  const prompt = `Siz o'zbek tilidagi "Zakovat" intellektual o'yinining hakamisiz.
Savol: ${question}
To'g'ri javob variantlari: ${expectedAnswers.join(", ")}
${explanation ? `Qo'shimcha izoh: ${explanation}` : ""}
O'yinchi javobi: ${userAnswer}

O'yinchi javobini baholang. Agar o'yinchi ma'no jihatdan to'g'ri javob bergan bo'lsa (kichik imlo xatosi, kirill/lotin farqi, qo'shimcha so'zlar yoki aniq sinonim bo'lsa ham), isCorrect = true deb belgilang. Faqat o'zbek tilida qisqa, do'stona va aniq izoh bering.`;

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isCorrect: {
            type: Type.BOOLEAN,
            description: "Javob ma'no jihatdan to'g'ri yoki noto'g'ri ekanligi",
          },
          feedbackUz: {
            type: Type.STRING,
            description: "O'zbek tilida hakamning qisqa izohi (1-2 gap)",
          },
        },
        required: ["isCorrect", "feedbackUz"],
      },
    },
  });

  const raw = (response.text ?? "{}").trim();
  return JSON.parse(raw) as { isCorrect: boolean; feedbackUz: string };
}

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Zephyr", "Fenrir"]);

function getLocalNetworkIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const ifaceList of Object.values(nets)) {
    if (!ifaceList) continue;
    for (const net of ifaceList) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  // Prioritize typical mobile hotspot / Wi-Fi ranges (192.168.*, 172.20.*, 10.*)
  return ips.sort((a, b) => {
    const score = (ip: string) =>
      ip.startsWith("192.168.43.") ||
      ip.startsWith("172.20.10.") ||
      ip.startsWith("192.168.137.")
        ? 0
        : ip.startsWith("192.168.")
          ? 1
          : 2;
    return score(a) - score(b);
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Hotspot / LAN network discovery for QR & local play
  app.get("/api/network-info", (_req, res) => {
    res.json({
      lanIps: getLocalNetworkIps(),
      port: PORT,
    });
  });

  // List active rooms for 1-tap hotspot discovery
  app.get("/api/rooms", (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => {
      const host = r.participants.find((p) => p.id === r.hostMemberId);
      return {
        pin: r.pin,
        hostName: host?.name || "Boshlovchi",
        teamCount: r.teams.length,
        participantCount: r.participants.length,
        bellashuvLocked: r.bellashuv.status === "active",
      };
    });
    res.json({ rooms: list.reverse() });
  });

  // Create room
  app.post("/api/rooms", (req, res) => {
    const { memberName, memberId } = req.body as {
      memberName?: string;
      memberId?: string;
    };
    const cleanName = (memberName || "").trim();
    if (!cleanName) {
      res.status(400).json({ error: "Ismingizni kiriting." });
      return;
    }

    const pin = generatePin();
    const uid = (memberId || `m-${Date.now()}`).trim();
    const creatorMember: TeamMember = { id: uid, name: cleanName };

    const initialTeam: TeamState = {
      id: `team-${Date.now()}`,
      name: "1-jamoa",
      ownerId: uid,
      isRenamed: false,
      members: [creatorMember],
      score: 0,
      theme: { ...DEFAULT_TEAM_THEME },
    };

    const room: RoomState = {
      pin,
      phase: "lobby",
      hostMemberId: uid,
      participants: [creatorMember],
      teams: [initialTeam],
      bellashuv: createInitialBellashuv(),
    };
    rooms.set(pin, room);
    res.json({ room });
  });

  // Join room by PIN (locked during active Bellashuv!)
  app.post("/api/rooms/join", (req, res) => {
    const { pin, memberName, memberId } = req.body as {
      pin?: string;
      memberName?: string;
      memberId?: string;
    };
    const cleanPin = (pin || "").replace(/\s+/g, "").trim();
    const cleanName = (memberName || "").trim();
    if (!cleanPin || !cleanName) {
      res.status(400).json({ error: "Xona kodi va ismingizni kiriting." });
      return;
    }

    const room = rooms.get(cleanPin);
    if (!room) {
      res.status(404).json({ error: "Bunday xona kodi topilmadi." });
      return;
    }

    const uid = (memberId || `m-${Date.now()}`).trim();
    const alreadyInRoom = room.participants.some((p) => p.id === uid);

    if (room.bellashuv.status === "active" && !alreadyInRoom) {
      res.status(403).json({
        error:
          "Bellashuv hozir davom etmoqda! Bellashuv tugaguncha yangi ishtirokchi qo'shila olmaydi.",
      });
      return;
    }

    if (!alreadyInRoom) {
      room.participants.push({ id: uid, name: cleanName });
    }
    broadcastRoom(cleanPin);
    res.json({ room });
  });

  app.get("/api/rooms/:pin", (req, res) => {
    const cleanPin = req.params.pin.replace(/\s+/g, "").trim();
    const room = rooms.get(cleanPin);
    if (!room) {
      res.status(404).json({ error: "Xona topilmadi." });
      return;
    }
    res.json({ room });
  });

  // 1. Gemini TTS
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, voiceName = "Kore", style } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Matn bo'sh bo'lmasligi kerak." });
        return;
      }

      const cleanText = text.trim().slice(0, 1800);
      const selectedVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : "Kore";
      const speechStyle =
        typeof style === "string" && style.trim()
          ? style.trim()
          : "Aniq, ravon va tantanali o'zbek tilidagi Zakovat boshlovchisi ovozida dona-dona qilib o'qing.";

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: speechStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data
      );
      const base64Audio = part?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: "Gemini ovozli javob qaytarmadi. Qayta urinib ko'ring.",
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: part?.inlineData?.mimeType || "audio/wav",
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Ovoz yaratishda xatolik yuz berdi.";
      console.error("[/api/tts] error:", message);
      res.status(500).json({ error: message });
    }
  });

  // 2. Gemini Audio Transcription
  app.post("/api/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType = "audio/webm" } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "Audio ma'lumot yuborilmadi." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: "Ushbu audio yozuvdagi o'zbek tilidagi nutqni aniq o'zbek lotin alifbosida matnga o'giring. Faqat foydalanuvchi aytgan javob so'zlarini yozing, ortiqcha izoh qo'shmang.",
            },
          ],
        },
      });

      const transcript = (response.text ?? "").trim();
      res.json({ transcript });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Ovozni matnga o'girishda xatolik yuz berdi.";
      console.error("[/api/transcribe] error:", message);
      res.status(500).json({ error: message });
    }
  });

  // 3. Gemini Answer Evaluator
  app.post("/api/evaluate-answer", async (req, res) => {
    try {
      const { question, expectedAnswers, userAnswer, explanation } = req.body as {
        question?: string;
        expectedAnswers?: string[];
        userAnswer?: string;
        explanation?: string;
      };

      if (!question || !userAnswer || !expectedAnswers?.length) {
        res.status(400).json({ error: "Savol va javob maydonlari to'liq emas." });
        return;
      }

      const result = await evaluateOpenAnswer(
        question,
        expectedAnswers,
        userAnswer,
        explanation
      );
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Javobni tekshirishda xatolik yuz berdi.";
      console.error("[/api/evaluate-answer] error:", message);
      res.status(500).json({ error: message });
    }
  });

  // 4. Gemini Bonus Question Generator
  app.post("/api/generate-question", async (req, res) => {
    try {
      const { category, existingPrompts = [] } = req.body as {
        category?: "zakovat" | "riddle" | "logic";
        existingPrompts?: string[];
      };

      const categoryLabel =
        category === "riddle"
          ? "O'zbekcha qiziqarli mantiqiy yoki xalqona topishmoq"
          : category === "logic"
            ? "O'zbekcha detektiv yoki matematik mantiqiy boshqotirma"
            : "O'zbekcha Zakovat intellektual o'yini uchun tarix, fan yoki madaniyatga oid savol";

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `O'zbek lotin alifbosida 1 ta yangi, qiziqarli va faktik aniq savol tuzing.
Turkum: ${categoryLabel}.
Quyidagi mavjud savollarni takrorlamang: ${existingPrompts.slice(0, 12).join(" | ")}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Savolning qisqa sarlavhasi" },
              prompt: { type: Type.STRING, description: "To'liq savol matni" },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "4 ta javob varianti (aniq 4 ta)",
              },
              correctIndex: {
                type: Type.INTEGER,
                description: "To'g'ri javob indeksi (0 dan 3 gacha)",
              },
              acceptedAnswers: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Og'zaki va yozma tekshirish uchun to'g'ri javoblar ro'yxati",
              },
              hint: { type: Type.STRING, description: "Yordamchi ishora (1 gap)" },
              explanation: {
                type: Type.STRING,
                description: "To'g'ri javobning qisqa mantiqiy izohi",
              },
            },
            required: [
              "title",
              "prompt",
              "options",
              "correctIndex",
              "acceptedAnswers",
              "hint",
              "explanation",
            ],
          },
        },
      });

      const raw = (response.text ?? "{}").trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Yangi savol yaratishda xatolik yuz berdi.";
      console.error("[/api/generate-question] error:", message);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });

  // Keepalive ping every 20s so mobile hotspot NATs do not drop idle sockets
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((client) => {
      const ext = client as WebSocket & { isAlive?: boolean };
      if (ext.isAlive === false) {
        client.terminate();
        return;
      }
      ext.isAlive = false;
      client.ping();
    });
  }, 20000);

  wss.on("close", () => clearInterval(heartbeatInterval));

  wss.on("connection", (ws) => {
    let subscribedPin: string | null = null;
    const extWs = ws as WebSocket & { isAlive?: boolean };
    extWs.isAlive = true;
    ws.on("pong", () => {
      extWs.isAlive = true;
    });

    ws.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(String(rawData)) as {
          type: string;
          pin?: string;
          teamId?: string;
          teamName?: string;
          memberId?: string;
          memberName?: string;
          points?: number;
          config?: BellashuvConfig;
          selectedOption?: number | null;
          answerText?: string;
        };

        const pin = (msg.pin || "").replace(/\s+/g, "").trim();
        if (!pin) return;
        const room = rooms.get(pin);
        if (!room) {
          sendSocketError(ws, "Xona topilmadi.");
          return;
        }

        if (msg.type === "room:subscribe") {
          subscribedPin = pin;
          if (!roomSockets.has(pin)) {
            roomSockets.set(pin, new Set());
          }
          roomSockets.get(pin)!.add(ws);
          ws.send(JSON.stringify({ type: "room:state", room }));
          return;
        }

        // Strict single-team membership & Bellashuv active lock on team:join
        if (msg.type === "team:join" && msg.teamId && msg.memberId && msg.memberName) {
          if (room.bellashuv.status === "active") {
            sendSocketError(
              ws,
              "Bellashuv davom etmoqda! Bellashuv tugaguncha jamoaga qo'shilish yopiq."
            );
            return;
          }

          const existingTeam = room.teams.find((t) =>
            t.members.some((m) => m.id === msg.memberId)
          );
          if (existingTeam) {
            sendSocketError(
              ws,
              "Siz allaqachon bitta jamoa a'zosisiz. Boshqa jamoaga o'ta olmaysiz!"
            );
            return;
          }

          const targetTeam = room.teams.find((t) => t.id === msg.teamId);
          if (!targetTeam) return;

          targetTeam.members.push({
            id: msg.memberId,
            name: msg.memberName.trim(),
          });
          if (!targetTeam.ownerId) {
            targetTeam.ownerId = msg.memberId;
          }
          broadcastRoom(pin);
          return;
        }

        // Create a new team (blocked if Bellashuv active, OR if member already belongs to a team!)
        if (msg.type === "team:add" && msg.memberId && msg.memberName) {
          if (room.bellashuv.status === "active") {
            sendSocketError(
              ws,
              "Bellashuv boshlangan! Tugaguncha yangi jamoa qo'shila olmaydi."
            );
            return;
          }

          const existingTeam = room.teams.find((t) =>
            t.members.some((m) => m.id === msg.memberId)
          );
          if (existingTeam) {
            sendSocketError(
              ws,
              "Siz allaqachon o'z jamoangizga egasiz. Boshqa jamoaga qo'shila olmaysiz!"
            );
            return;
          }

          const nextNum = room.teams.length + 1;
          const cleanTeamName = (msg.teamName || `${nextNum}-jamoa`).trim();
          const newTeam: TeamState = {
            id: `team-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: cleanTeamName,
            ownerId: msg.memberId,
            isRenamed: Boolean(msg.teamName && msg.teamName.trim()),
            members: [{ id: msg.memberId, name: msg.memberName.trim() }],
            score: 0,
            theme: msg.teamName
              ? await generateTeamTheme(cleanTeamName)
              : { ...DEFAULT_TEAM_THEME },
          };
          room.teams.push(newTeam);
          broadcastRoom(pin);
          return;
        }

        // Only the creator/owner of that team can rename it!
        if (msg.type === "team:rename" && msg.teamId && msg.teamName && msg.memberId) {
          const targetTeam = room.teams.find((t) => t.id === msg.teamId);
          const nextName = msg.teamName.trim();
          if (!targetTeam || !nextName) return;

          if (targetTeam.ownerId !== msg.memberId) {
            sendSocketError(
              ws,
              "Bu jamoani boshqa ishtirokchi yaratgan — siz uning nomini o'zgartira olmaysiz!"
            );
            return;
          }

          targetTeam.name = nextName;
          targetTeam.isRenamed = true;
          targetTeam.theme = await generateTeamTheme(nextName);
          broadcastRoom(pin);
          return;
        }

        if (msg.type === "room:start") {
          room.phase = "playing";
          broadcastRoom(pin);
          return;
        }

        if (msg.type === "room:lobby") {
          room.phase = "lobby";
          broadcastRoom(pin);
          return;
        }

        if (msg.type === "team:score" && msg.teamId && typeof msg.points === "number") {
          const targetTeam = room.teams.find((t) => t.id === msg.teamId);
          if (!targetTeam) return;
          targetTeam.score += msg.points;
          broadcastRoom(pin);
          return;
        }

        // Bellashuv: start live team vs team match with config
        if (msg.type === "bellashuv:start" && msg.config) {
          if (room.bellashuv.status === "active") return;
          const count = Math.min(
            ALL_BELLASHUV_POOL.length,
            Math.max(3, Number(msg.config.questionCount) || 5)
          );
          const secs = Math.min(
            120,
            Math.max(10, Number(msg.config.secondsPerQuestion) || 30)
          );
          const mode =
            msg.config.answerMode === "written" ||
            msg.config.answerMode === "oral"
              ? msg.config.answerMode
              : "test";

          // Shuffle pool deterministically/randomly per match
          const shuffled = [...ALL_BELLASHUV_POOL].sort(() => Math.random() - 0.5);
          const questionIds = shuffled.slice(0, count).map((q) => q.id);

          const scores: Record<string, number> = {};
          for (const t of room.teams) {
            scores[t.id] = 0;
          }

          room.bellashuv = {
            status: "active",
            locked: true,
            config: {
              secondsPerQuestion: secs,
              questionCount: count,
              answerMode: mode,
            },
            questionIds,
            currentIndex: 0,
            questionEndsAt: null,
            revealed: false,
            submissions: {},
            scores,
          };

          scheduleQuestionTimer(pin);
          broadcastRoom(pin);
          return;
        }

        // Bellashuv: submit team answer
        if (msg.type === "bellashuv:answer" && msg.teamId && msg.memberId) {
          const b = room.bellashuv;
          if (b.status !== "active" || b.revealed) return;

          const team = room.teams.find((t) => t.id === msg.teamId);
          if (!team || !team.members.some((m) => m.id === msg.memberId)) {
            sendSocketError(ws, "Faqat o'z jamoangiz nomidan javob bera olasiz.");
            return;
          }

          if (b.submissions[team.id]) return;

          const qId = b.questionIds[b.currentIndex];
          const question = ALL_BELLASHUV_POOL.find((q) => q.id === qId);
          if (!question) return;

          let isCorrect = false;
          let answerText = (msg.answerText || "").trim();
          let feedbackUz = "";
          const selectedOption =
            typeof msg.selectedOption === "number" ? msg.selectedOption : null;

          if (b.config.answerMode === "test" && selectedOption !== null) {
            isCorrect = selectedOption === question.correctIndex;
            answerText = question.options[selectedOption] || "";
            feedbackUz = isCorrect
              ? "To'g'ri javob!"
              : `Noto'g'ri. To'g'ri javob: ${question.options[question.correctIndex]}`;
          } else if (answerText) {
            const evalRes = await evaluateOpenAnswer(
              question.prompt,
              question.acceptedAnswers,
              answerText,
              question.explanation
            );
            isCorrect = evalRes.isCorrect;
            feedbackUz = evalRes.feedbackUz;
          } else {
            return;
          }

          const pointsAwarded = isCorrect ? question.points : 0;
          b.submissions[team.id] = {
            teamId: team.id,
            teamName: team.name,
            answerText,
            selectedOption,
            isCorrect,
            pointsAwarded,
            feedbackUz,
          };
          if (pointsAwarded > 0) {
            b.scores[team.id] = (b.scores[team.id] || 0) + pointsAwarded;
            team.score += pointsAwarded;
          }

          // If all active teams with members have answered, reveal immediately
          const activeTeams = room.teams.filter((t) => t.members.length > 0);
          const allAnswered =
            activeTeams.length > 0 &&
            activeTeams.every((t) => Boolean(b.submissions[t.id]));
          if (allAnswered) {
            clearRoomTimer(pin);
            b.revealed = true;
            b.questionEndsAt = null;
          }

          broadcastRoom(pin);
          return;
        }

        // Bellashuv: reveal current question manually
        if (msg.type === "bellashuv:reveal") {
          if (room.bellashuv.status !== "active") return;
          clearRoomTimer(pin);
          room.bellashuv.revealed = true;
          room.bellashuv.questionEndsAt = null;
          broadcastRoom(pin);
          return;
        }

        // Bellashuv: advance to next question or finish
        if (msg.type === "bellashuv:next") {
          const b = room.bellashuv;
          if (b.status !== "active") return;
          clearRoomTimer(pin);
          if (b.currentIndex + 1 < b.questionIds.length) {
            b.currentIndex += 1;
            b.revealed = false;
            b.submissions = {};
            scheduleQuestionTimer(pin);
          } else {
            b.status = "finished";
            b.locked = false;
            b.questionEndsAt = null;
            b.revealed = true;
          }
          broadcastRoom(pin);
          return;
        }

        // Bellashuv: reset to waiting lobby so new teams can join again
        if (msg.type === "bellashuv:reset") {
          clearRoomTimer(pin);
          room.bellashuv = createInitialBellashuv();
          broadcastRoom(pin);
        }
      } catch (err) {
        console.error("[WS message error]", err);
      }
    });

    ws.on("close", () => {
      if (subscribedPin && roomSockets.has(subscribedPin)) {
        roomSockets.get(subscribedPin)!.delete(ws);
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Zakovat o'yna server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
