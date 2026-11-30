export type GameSection =
  | "hub"
  | "zakovat"
  | "topishmoqlar"
  | "krosvord"
  | "mantiqiy"
  | "bellashuv";

export type AnswerStyle = "test" | "oral";

export type MediaKind = "image" | "audio" | "video" | "text";

export type AudioPresetId =
  | "morse_sos"
  | "pentatonic_scale"
  | "pendulum_clock"
  | "sonar_echo";

export type VideoSceneId =
  | "solar_eclipse"
  | "silk_road_map"
  | "pendulum_wave"
  | "fibonacci_spiral";

export interface QuizQuestion {
  id: string;
  section: "zakovat" | "topishmoqlar" | "mantiqiy";
  mediaKind: MediaKind;
  mediaLabel: string;
  title: string;
  prompt: string;
  imageSrc?: string;
  imageAlt?: string;
  audioPreset?: AudioPresetId;
  audioTitle?: string;
  videoScene?: VideoSceneId;
  videoTitle?: string;
  options: [string, string, string, string];
  correctIndex: number;
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
  points: number;
}

export interface CrosswordClue {
  number: number;
  direction: "across" | "down";
  row: number;
  col: number;
  answer: string;
  clue: string;
}

export interface CrosswordPuzzle {
  id: string;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  clues: CrosswordClue[];
}

export type SpeakerVoice = "Kore" | "Puck" | "Charon" | "Zephyr";

export interface SpeakerState {
  isOpen: boolean;
  autoRead: boolean;
  voice: SpeakerVoice;
  playbackRate: number;
  isLoading: boolean;
  isPlaying: boolean;
  currentText: string;
  error: string | null;
}

export interface TeamTheme {
  background: string;
  imageUrl?: string;
  textColor: string;
  mutedTextColor: string;
  borderColor: string;
}

export interface TeamMember {
  id: string;
  name: string;
}

export interface TeamState {
  id: string;
  name: string;
  ownerId: string | null;
  isRenamed: boolean;
  members: TeamMember[];
  score: number;
  theme: TeamTheme;
}

export interface BellashuvConfig {
  secondsPerQuestion: number;
  questionCount: number;
  answerMode: "test" | "written" | "oral";
}

export interface BellashuvSubmission {
  teamId: string;
  teamName: string;
  answerText: string;
  selectedOption: number | null;
  isCorrect: boolean;
  pointsAwarded: number;
  feedbackUz: string;
}

export interface BellashuvState {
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

export interface RoomState {
  pin: string;
  phase: "lobby" | "playing";
  hostMemberId: string;
  participants: TeamMember[];
  teams: TeamState[];
  bellashuv: BellashuvState;
}
