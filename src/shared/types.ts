export const STATES = [
  "idle", "walk", "run", "sit", "sleep", "look",
  "typing", "typingFast", "jump", "happy", "thinking", "drag", "drop", "error",
  "groom", "stretch", "yawn", "wiggle", "scroll", "peek", "remind",
] as const;
export type PetState = (typeof STATES)[number];

/** A custom character can't be used until each of these states has its own animation. */
export const REQUIRED_STATES: readonly PetState[] = ["idle", "walk", "sit", "sleep", "jump", "drag", "happy", "typing"];

export const STATE_LABELS: Record<PetState, string> = {
  idle: "Idle (incl. blink)", walk: "Moving — Walk", run: "Moving — Run (fast / far cursor)",
  sit: "Sit (short idle / stay)", sleep: "Sleep (long idle)",
  look: "Look (mouse / waiting)", typing: "Typing (keyboard)", typingFast: "Typing fast (fiery burst)",
  jump: "Jump (click / AI done)",
  happy: "Happy (AI done / pet / celebrate)", thinking: "Thinking (AI working / hooks)", drag: "Drag", drop: "Drop",
  error: "Error",
  groom: "Groom (idle quirk)", stretch: "Stretch (idle quirk / wake up)", yawn: "Yawn (idle quirk / before sleep)", wiggle: "Wiggle & pounce (idle quirk)",
  scroll: "Scroll (you scroll a page)", peek: "Peek (peek mode)", remind: "Remind (nudge / poke user)",
};

export const AGENTS = ["claude", "codex", "cursor", "antigravity", "opencode", "custom"] as const;
export type AgentId = (typeof AGENTS)[number];
export type AgentState = "idle" | "thinking" | "working" | "waiting" | "completed" | "error";

export interface Reminder {
  id: string;
  emoji: string;
  /** "once" fires at the next `time` and then switches itself off (message reminder). */
  kind: "interval" | "daily" | "once";
  /** Minutes between reminders (interval). */
  every: number;
  /** "HH:MM" (daily). */
  time: string;
  /** Custom text; empty for built-ins (they use localized lines). */
  text: string;
  enabled: boolean;
  builtin?: boolean;
}

export interface NotifySettings {
  enabled: boolean;
  language: "id" | "en";
  bubbleSeconds: number;
  sound: boolean;
  quiet: { enabled: boolean; from: string; to: string };
  greetings: boolean;
  chatter: boolean;
  chatterEvery: number;
  agentReactions: boolean;
  praise: boolean;
  reactions: boolean;
  reminders: Reminder[];
  /** What the pet calls you in reminders and greetings. */
  userName: string;
  /** Note pinned above the pet's head. */
  pinned: string;
}

export interface FocusSettings {
  workMin: number;
  breakMin: number;
  longBreakMin: number;
  /** Work sessions before a long break. */
  cycles: number;
  badge: boolean;
}
export const DEFAULT_FOCUS: FocusSettings = { workMin: 25, breakMin: 5, longBreakMin: 15, cycles: 4, badge: true };

export interface BondState {
  xp: number;
  /** Local date (YYYY-MM-DD) the per-day caps below belong to. */
  day: string;
  dayXp: Record<string, number>;
  streak: number;
  /** Last day the daily bonus was claimed. */
  last: string;
}
export const DEFAULT_BOND: BondState = { xp: 0, day: "", dayXp: {}, streak: 0, last: "" };

export interface CalendarSettings {
  enabled: boolean;
  /** Published .ics feed URLs (Outlook, Google, iCloud...). */
  urls: string[];
  leadMin: number;
  /** Show event titles in bubbles (off = just "Meeting"). */
  titles: boolean;
}
export const DEFAULT_CALENDAR: CalendarSettings = { enabled: false, urls: [], leadMin: 5, titles: true };

export const DEFAULT_REMINDERS: Reminder[] = [
  { id: "water", emoji: "", kind: "interval", every: 45, time: "", text: "", enabled: true, builtin: true },
  { id: "eyes", emoji: "", kind: "interval", every: 20, time: "", text: "", enabled: false, builtin: true },
  { id: "posture", emoji: "", kind: "interval", every: 60, time: "", text: "", enabled: true, builtin: true },
  { id: "stretch", emoji: "", kind: "interval", every: 60, time: "", text: "", enabled: true, builtin: true },
  { id: "lunch", emoji: "", kind: "daily", every: 60, time: "12:00", text: "", enabled: false, builtin: true },
  { id: "sleep", emoji: "", kind: "daily", every: 60, time: "23:30", text: "", enabled: false, builtin: true },
];

export const DEFAULT_NOTIFY: NotifySettings = {
  enabled: true,
  language: "id",
  bubbleSeconds: 8,
  sound: true,
  quiet: { enabled: false, from: "22:00", to: "07:00" },
  greetings: true,
  // Off by default: bubbles are kept for things that matter (reminders, pomodoro, agents).
  chatter: false,
  chatterEvery: 45,
  agentReactions: true,
  praise: true,
  reactions: true,
  reminders: DEFAULT_REMINDERS,
  userName: "",
  pinned: "",
};

export type PeekEdge = "right" | "left" | "top" | "bottom";

export function normalizePeekEdge(v: unknown): PeekEdge {
  return v === "left" || v === "top" || v === "bottom" || v === "right" ? v : "right";
}

export interface Settings {
  enabled: boolean;
  launchAtLogin: boolean;
  alwaysOnTop: boolean;
  /** Manual Game Mode: drop always-on-top until turned off. */
  gameMode: boolean;
  /** When macOS Game Mode is detected, temporarily drop always-on-top. */
  autoGameMode: boolean;
  monitor: string;
  character: string;
  scale: number;
  fps: number | null;
  speed: number;
  position: { x: number; y: number };
  mouseInteraction: boolean;
  followCursor: boolean;
  keyboardInteraction: boolean;
  /** Dance with floating notes while music / YouTube is playing. */
  musicDance: boolean;
  randomMotion: boolean;
  sleepMode: boolean;
  wanderEvery: number;
  sitAfter: number;
  sleepAfter: number;
  /** Hide at the screen edge and only come out for reminders. */
  peekMode: boolean;
  /** Which screen edge peek mode docks to. */
  peekEdge: PeekEdge;
  agent: { enabled: boolean; port: number; agents: Record<AgentId, boolean> };
  notify: NotifySettings;
  focus: FocusSettings;
  calendar: CalendarSettings;
  bond: BondState;
  /** Equipped accessory ids (only those unlocked by the bond level are drawn). */
  accessories: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  launchAtLogin: false,
  alwaysOnTop: true,
  gameMode: false,
  autoGameMode: true,
  monitor: "",
  character: "cat",
  scale: 3,
  fps: null,
  speed: 60,
  position: { x: 0.5, y: 0.92 },
  mouseInteraction: true,
  followCursor: false,
  keyboardInteraction: true,
  musicDance: true,
  randomMotion: true,
  sleepMode: true,
  wanderEvery: 15,
  sitAfter: 45,
  sleepAfter: 180,
  peekMode: false,
  peekEdge: "right",
  agent: {
    enabled: false,
    port: 47321,
    agents: { claude: true, codex: true, cursor: true, antigravity: true, opencode: true, custom: true },
  },
  notify: DEFAULT_NOTIFY,
  focus: DEFAULT_FOCUS,
  calendar: DEFAULT_CALENDAR,
  bond: DEFAULT_BOND,
  accessories: [],
};

export function withDefaults(raw: Partial<Settings> | null | undefined): Settings {
  const r = (raw ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    peekEdge: normalizePeekEdge(r.peekEdge),
    position: { ...DEFAULT_SETTINGS.position, ...(r.position ?? {}) },
    agent: {
      ...DEFAULT_SETTINGS.agent,
      ...(r.agent ?? {}),
      agents: { ...DEFAULT_SETTINGS.agent.agents, ...(r.agent?.agents ?? {}) },
    },
    focus: { ...DEFAULT_FOCUS, ...(r.focus ?? {}) },
    calendar: { ...DEFAULT_CALENDAR, ...(r.calendar ?? {}), urls: Array.isArray(r.calendar?.urls) ? r.calendar!.urls.filter((u) => typeof u === "string") : [] },
    bond: { ...DEFAULT_BOND, ...(r.bond ?? {}), dayXp: { ...(r.bond?.dayXp ?? {}) } },
    accessories: Array.isArray(r.accessories) ? r.accessories.filter((a) => typeof a === "string") : [],
    notify: {
      ...DEFAULT_NOTIFY,
      ...(r.notify ?? {}),
      quiet: { ...DEFAULT_NOTIFY.quiet, ...(r.notify?.quiet ?? {}) },
      reminders: Array.isArray(r.notify?.reminders) ? r.notify!.reminders : DEFAULT_NOTIFY.reminders,
    },
  };
}

// ---- sprite configuration (sprite.json) ----
export interface AnimationDef {
  /** First frame index (row-major) when `frames` is not given. */
  start?: number;
  count?: number;
  /** Explicit frame indices; overrides start/count. */
  frames?: number[];
  fps: number;
  loop?: boolean;
}
export interface SpriteConfig {
  name: string;
  frameWidth: number;
  frameHeight: number;
  animations: Record<string, AnimationDef>;
  /** pet state -> animation name. Missing states fall back to an animation with the same name, then idle. */
  states: Partial<Record<PetState, string>>;
  /** Display size multiplier for large images (1 = pixel art at native size). */
  renderScale: number;
  /** Smooth scaling (for high-resolution art). Pixel art keeps this off. */
  smooth: boolean;
  /** Extra animation names to play at random while idle. */
  quirks: string[];
  /** "strips": built one row per state (the state-by-state importer). */
  source?: "strips";
  /** Per-frame head position (x, y in frame pixels) for accessories; bundled characters only. */
  anchors?: { x: number; y: number }[];
}
