import type { AnimationDef, PetState, SpriteConfig } from "../shared/types";
import { REQUIRED_STATES, STATES } from "../shared/types";

/** States that borrow a related animation before falling back to idle. */
const FALLBACK: Partial<Record<PetState, PetState>> = {
  run: "walk",
  typingFast: "typing",
  scroll: "typing",
  peek: "sit",
  remind: "look",
};

/** Speed boost when borrowing a fallback animation (e.g. run→walk, typingFast→typing). */
const FALLBACK_FPS_MUL: Partial<Record<PetState, number>> = {
  run: 1.5,
  typingFast: 1.6,
};

export interface ResolvedAnim {
  name: string;
  frames: number[];
  fps: number;
  loop: boolean;
}

const num = (v: unknown, d: number, min: number, max: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : d;
  return Math.min(max, Math.max(min, n));
};

/** Validate/repair untrusted sprite JSON. Throws only when nothing usable can be built. */
export function normalizeConfig(raw: unknown): SpriteConfig {
  const r = (raw ?? {}) as Record<string, any>;
  const frameWidth = Math.round(num(r.frameWidth, 32, 1, 4096));
  const frameHeight = Math.round(num(r.frameHeight, 32, 1, 4096));
  const animations: Record<string, AnimationDef> = {};
  for (const [name, a] of Object.entries((r.animations ?? {}) as Record<string, any>)) {
    if (!a || typeof a !== "object" || name.length > 40) continue;
    const def: AnimationDef = { fps: num(a.fps, 6, 0.5, 60), loop: a.loop !== false };
    if (Array.isArray(a.frames) && a.frames.length) {
      def.frames = a.frames.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0).slice(0, 256);
      if (!def.frames!.length) continue;
    } else {
      def.start = Math.round(num(a.start, 0, 0, 100000));
      def.count = Math.round(num(a.count, 1, 1, 256));
    }
    animations[name] = def;
  }
  if (!Object.keys(animations).length) animations.idle = { start: 0, count: 1, fps: 4, loop: true };
  const states: SpriteConfig["states"] = {};
  for (const s of [...STATES, "blink" as PetState]) {
    const target = r.states?.[s];
    if (typeof target === "string" && animations[target]) (states as Record<string, string>)[s] = target;
  }
  const renderScale = Math.round(num(r.renderScale, 1, 0.02, 4) * 10000) / 10000;
  const quirks = Array.isArray(r.quirks)
    ? r.quirks.filter((q: unknown) => typeof q === "string" && !!animations[q as string]).slice(0, 16)
    : [];
  return {
    name: String(r.name ?? "Custom").slice(0, 60), frameWidth, frameHeight, animations, states,
    renderScale, smooth: typeof r.smooth === "boolean" ? r.smooth : renderScale < 0.5, quirks,
    ...(r.source === "strips" ? { source: "strips" as const } : {}),
    ...(Array.isArray(r.anchors)
      ? { anchors: r.anchors.slice(0, 1024).map((a: any) => ({ x: Number(a?.x) || 0, y: Number(a?.y) || 0 })) }
      : {}),
  };
}

export function resolveAnim(cfg: SpriteConfig, state: string, fpsOverride: number | null): ResolvedAnim | null {
  if (state.startsWith("custom:")) {
    const n = state.slice(7);
    if (!cfg.animations[n]) return null;
    return resolveAnim({ ...cfg, states: { idle: n } }, "idle", fpsOverride);
  }
  const st = state as PetState;
  const own = (s: string) => (cfg.states as Record<string, string | undefined>)[s] ?? (cfg.animations[s] ? s : undefined);
  const direct = own(st);
  const fallbackName = !direct && FALLBACK[st] ? own(FALLBACK[st]!) : undefined;
  const name =
    direct ??
    fallbackName ??
    (state === "blink" ? undefined : cfg.states.idle ?? (cfg.animations.idle ? "idle" : Object.keys(cfg.animations)[0]));
  if (!name || !cfg.animations[name]) return null;
  const a = cfg.animations[name];
  const frames = a.frames ?? Array.from({ length: a.count ?? 1 }, (_, i) => (a.start ?? 0) + i);
  const fps = fpsOverride && fpsOverride > 0
    ? fpsOverride
    : !direct && fallbackName && FALLBACK_FPS_MUL[st]
      ? a.fps * FALLBACK_FPS_MUL[st]!
      : a.fps;
  return { name, frames, fps, loop: a.loop !== false };
}

export function hasAnim(cfg: SpriteConfig, state: string): boolean {
  if (state.startsWith("custom:")) return !!cfg.animations[state.slice(7)];
  return !!(cfg.states[state as PetState] || cfg.animations[state]);
}

/** Required states that still have no animation of their own (empty = the character is usable). */
export function missingStates(cfg: SpriteConfig): PetState[] {
  return REQUIRED_STATES.filter((s) => !hasAnim(cfg, s));
}

/** Auto-split a sheet into one animation per row (row0, row1, ...). */
export function gridAnimations(imgW: number, imgH: number, fw: number, fh: number, fps = 6): Record<string, AnimationDef> {
  const cols = Math.max(1, Math.floor(imgW / fw));
  const rows = Math.max(1, Math.floor(imgH / fh));
  const out: Record<string, AnimationDef> = {};
  for (let r = 0; r < rows; r++) out[`row${r + 1}`] = { start: r * cols, count: cols, fps, loop: true };
  return out;
}

export interface LoadedSprite {
  cfg: SpriteConfig;
  img: HTMLImageElement;
  cols: number;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("image failed to load"));
    img.src = src;
  });
}

export async function buildSprite(rawCfg: unknown, src: string): Promise<LoadedSprite> {
  const img = await loadImage(src);
  const cfg = normalizeConfig(rawCfg);
  return { cfg, img, cols: Math.max(1, Math.floor(img.naturalWidth / cfg.frameWidth)) };
}

/** Clamp to 0–3 quarter-turns clockwise. */
export const quarterTurns = (rotate: number) => ((Math.round(rotate) % 4) + 4) % 4;

/** Dest size after quarter-turn rotate; odd turns swap w/h (AC-PEEK-006). */
export function rotatedDestSize(w: number, h: number, rotate: number): { dw: number; dh: number } {
  return quarterTurns(rotate) % 2 ? { dw: h, dh: w } : { dw: w, dh: h };
}

/** Worn accessories stay upright; skip them whenever peek rotation is active. */
export const accessoriesOkForRotate = (rotate: number) => quarterTurns(rotate) === 0;

export function drawFrame(
  ctx: CanvasRenderingContext2D, sprite: LoadedSprite, frame: number,
  w: number, h: number, flip: boolean, rotate = 0,
) {
  const { cfg, img, cols } = sprite;
  const sx = (frame % cols) * cfg.frameWidth;
  const sy = Math.floor(frame / cols) * cfg.frameHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = cfg.smooth;
  ctx.imageSmoothingQuality = "high";
  if (sx + cfg.frameWidth > img.naturalWidth || sy + cfg.frameHeight > img.naturalHeight) return;
  const r = quarterTurns(rotate);
  const { dw, dh } = rotatedDestSize(w, h, r);
  ctx.save();
  // Quarter-turns clockwise about the canvas centre, with the flip applied to the art first. Flipping the
  // turned image instead would mirror the turn and point a peeking head out of the desktop.
  ctx.translate(w / 2, h / 2);
  if (r) ctx.rotate((r * Math.PI) / 2);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, cfg.frameWidth, cfg.frameHeight, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

export interface BuiltinInfo { id: string; name: string }

let manifest: Promise<BuiltinInfo[]> | null = null;
/** Characters shipped inside the app (public/characters/index.json). */
export function builtinCharacters(): Promise<BuiltinInfo[]> {
  manifest ??= fetch("/characters/index.json").then((r) => r.json()).catch(() => [{ id: "cat", name: "Pixel Frenchie" }]);
  return manifest;
}

export async function loadBuiltin(id: string): Promise<LoadedSprite> {
  const cfg = await (await fetch(`/characters/${id}/sprite.json`)).json();
  return buildSprite(cfg, `/characters/${id}/sheet.png`);
}

export const loadBuiltinCat = () => loadBuiltin("cat");
