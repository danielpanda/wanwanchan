import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { accessoriesOkForRotate, drawFrame, gridAnimations, hasAnim, normalizeConfig, resolveAnim, rotatedDestSize, type LoadedSprite } from "../src/pet/sprite";
import { peekLayout } from "../src/pet/peek";
import { STATES } from "../src/shared/types";

describe("sprite config", () => {
  it("repairs garbage input", () => {
    const c = normalizeConfig({ frameWidth: -5, frameHeight: "x", animations: { a: { fps: 9999, count: 3 }, b: null }, states: { walk: "nope", idle: "a" } });
    expect(c.frameWidth).toBe(1);
    expect(c.frameHeight).toBe(32);
    expect(c.animations.a.fps).toBe(60);
    expect(c.animations.b).toBeUndefined();
    expect(c.states.walk).toBeUndefined();
    expect(c.states.idle).toBe("a");
  });

  it("always has at least one animation", () => {
    expect(Object.keys(normalizeConfig(null).animations)).toEqual(["idle"]);
  });

  it("resolves explicit mapping, then same-name, then idle fallback", () => {
    const c = normalizeConfig({
      frameWidth: 16, frameHeight: 16,
      animations: { idle: { start: 0, count: 2, fps: 4 }, go: { start: 2, count: 4, fps: 8 } },
      states: { walk: "go" },
    });
    expect(resolveAnim(c, "walk", null)!.frames).toEqual([2, 3, 4, 5]);
    expect(resolveAnim(c, "idle", null)!.name).toBe("idle");
    expect(resolveAnim(c, "sleep", null)!.name).toBe("idle");
    expect(resolveAnim(c, "blink", null)).toBeNull();
    expect(hasAnim(c, "blink")).toBe(false);
    expect(resolveAnim(c, "walk", 12)!.fps).toBe(12);
  });

  it("supports explicit frame lists", () => {
    const c = normalizeConfig({ animations: { look: { frames: [4, 3, 4, 5], fps: 3 } }, states: { look: "look" } });
    expect(resolveAnim(c, "look", null)!.frames).toEqual([4, 3, 4, 5]);
  });

  it("defaults display size and supports custom quirk animations", () => {
    const c = normalizeConfig({ frameWidth: 512, animations: { idle: { start: 0, count: 1, fps: 4 }, dance: { start: 1, count: 4, fps: 8 } }, quirks: ["dance", "nope"], renderScale: 0.1 });
    expect(c.renderScale).toBe(0.1);
    expect(c.smooth).toBe(true);
    expect(c.quirks).toEqual(["dance"]);
    expect(hasAnim(c, "custom:dance")).toBe(true);
    expect(resolveAnim(c, "custom:dance", null)!.frames).toEqual([1, 2, 3, 4]);
    expect(normalizeConfig({}).smooth).toBe(false);
  });

  it("grid helper splits rows", () => {
    const g = gridAnimations(128, 64, 32, 32);
    expect(g.row1).toMatchObject({ start: 0, count: 4 });
    expect(g.row2).toMatchObject({ start: 4, count: 4 });
  });

  it("default cat config is valid and covers legacy blink + core states", () => {
    expect(STATES).not.toContain("blink");
    const raw = JSON.parse(readFileSync("public/characters/cat/sprite.json", "utf8"));
    const c = normalizeConfig(raw);
    for (const s of ["idle","blink","walk","run","sit","sleep","look","typing","jump","happy","thinking","drag","drop","error","groom","stretch","yawn","wiggle"] as const) {
      expect(hasAnim(c, s), s).toBe(true);
    }
    expect(resolveAnim(c, "blink", null)!.name).toBe("blink");
  });

  it("applies fallback animations and FPS boosts for run, typingFast, and remind", () => {
    const c = normalizeConfig({
      animations: {
        idle: { start: 0, count: 1, fps: 4 },
        walk: { start: 1, count: 4, fps: 8 },
        typing: { start: 5, count: 4, fps: 8 },
        look: { start: 9, count: 2, fps: 3 },
      },
      states: { idle: "idle", walk: "walk", typing: "typing", look: "look" },
    });
    expect(resolveAnim(c, "run", null)).toMatchObject({ name: "walk", fps: 12 });
    expect(resolveAnim(c, "run", 20)).toMatchObject({ name: "walk", fps: 20 });
    expect(resolveAnim(c, "typingFast", null)).toMatchObject({ name: "typing", fps: 12.8 });
    expect(resolveAnim(c, "remind", null)).toMatchObject({ name: "look", fps: 3 });
  });

  it("prefers own peek animation over sit fallback", () => {
    const c = normalizeConfig({
      animations: {
        idle: { start: 0, count: 1, fps: 4 },
        sit: { start: 1, count: 2, fps: 3 },
        peek: { start: 3, count: 4, fps: 3 },
      },
      states: { peek: "peek", sit: "sit" },
    });
    expect(resolveAnim(c, "peek", null)!.name).toBe("peek");
    expect(resolveAnim(c, "peek", null)!.frames).toEqual([3, 4, 5, 6]);
    const noPeek = normalizeConfig({
      animations: { idle: { start: 0, count: 1, fps: 4 }, sit: { start: 1, count: 2, fps: 3 } },
      states: { sit: "sit" },
    });
    expect(resolveAnim(noPeek, "peek", null)!.name).toBe("sit");
  });

  it("swaps dest size on odd quarter-turns and hides accessories when rotated", () => {
    expect(rotatedDestSize(68, 64, 0)).toEqual({ dw: 68, dh: 64 });
    expect(rotatedDestSize(68, 64, 1)).toEqual({ dw: 64, dh: 68 });
    expect(rotatedDestSize(68, 64, 2)).toEqual({ dw: 68, dh: 64 });
    expect(rotatedDestSize(68, 64, 3)).toEqual({ dw: 64, dh: 68 });
    expect(accessoriesOkForRotate(0)).toBe(true);
    expect(accessoriesOkForRotate(3)).toBe(false);
  });
});

/** Canvas stand-in for node: records the transform calls drawFrame makes and replays them as 2D maths. */
function recordCtx() {
  // canvas matrix [a b c d e f]: (x, y) → (a·x + c·y + e, b·x + d·y + f); every call multiplies it on the right
  let m = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  const mul = (n: number[]) => [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
  let draw = { m: [1, 0, 0, 1, 0, 0], box: [0, 0, 0, 0] };
  const ctx = {
    imageSmoothingEnabled: true, imageSmoothingQuality: "low",
    clearRect() {}, save() { stack.push(m); }, restore() { m = stack.pop()!; },
    translate(x: number, y: number) { m = mul([1, 0, 0, 1, x, y]); },
    scale(x: number, y: number) { m = mul([x, 0, 0, y, 0, 0]); },
    rotate(t: number) { m = mul([Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0]); },
    drawImage(_img: unknown, ...args: number[]) { draw = { m: [...m], box: args.slice(-4) }; },
  };
  /** Canvas position of a point of the drawn art; u across, v down, both 0–1. */
  const at = (u: number, v: number) => {
    const [a, b, c, d, e, f] = draw.m, [x, y, w, h] = draw.box, px = x + u * w, py = y + v * h;
    return [a * px + c * py + e, b * px + d * py + f];
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, at, dest: () => draw.box };
}

describe("drawFrame", () => {
  /** Art authored as peeking up from the bottom of the frame: the head sits at the top of the cell. */
  const sprite = { cfg: normalizeConfig({ frameWidth: 64, frameHeight: 64 }), img: { naturalWidth: 64, naturalHeight: 64 }, cols: 1 } as unknown as LoadedSprite;
  const sides = [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]; // top, right, bottom, left: one clockwise quarter-turn apart

  it("turns a quarter clockwise per step and swaps dest w/h on odd turns; a flip never reverses the turn", () => {
    for (const flip of [false, true]) for (const [w, h] of [[64, 64], [68, 64]]) for (let r = 0; r < 4; r++) {
      const { ctx, at, dest } = recordCtx();
      drawFrame(ctx, sprite, 0, w, h, flip, r);
      const [hx, hy] = at(0.5, 0), [fx, fy] = at(0.5, 1), where = `flip=${flip} ${w}×${h} rotate=${r}`;
      expect(hx, where).toBeCloseTo(sides[r][0] * w);
      expect(hy, where).toBeCloseTo(sides[r][1] * h);
      expect(fx, where).toBeCloseTo(sides[(r + 2) % 4][0] * w);
      expect(fy, where).toBeCloseTo(sides[(r + 2) % 4][1] * h);
      expect(dest().slice(2), where).toEqual(r % 2 ? [h, w] : [w, h]);
      expect(ctx.imageSmoothingEnabled).toBe(false); // pixel art stays crisp while turned
    }
  });

  it("still mirrors an unrotated frame when flipping", () => {
    const { ctx, at } = recordCtx();
    drawFrame(ctx, sprite, 0, 64, 64, true);
    expect(at(0, 0.5)).toEqual([64, 32]); // the art's left edge lands on the canvas' right
  });

  it("peek: the head points into the desktop and stays visible from every edge", () => {
    const W = 2000, H = 1000, cw = 64, ch = 64;
    const onScreen = ([px, py]: number[]) => px >= 0 && px <= W && py >= 0 && py <= H;
    for (const edge of ["bottom", "right", "top", "left"] as const) {
      const d = peekLayout(edge, W, H, cw, ch, { x: 900, y: 500 }, false);
      const { ctx, at } = recordCtx();
      drawFrame(ctx, sprite, 0, cw, ch, d.facing < 0, d.rotate);
      // pet.ts places the canvas with its bottom-centre on the dock point
      const screen = (u: number, v: number) => { const [px, py] = at(u, v); return [d.x - cw / 2 + px, d.y - ch + py]; };
      expect(onScreen(screen(0.5, 0)), `${edge}:fallback head`).toBe(true); // head
      expect(onScreen(screen(0.5, 1)), `${edge}:fallback feet`).toBe(false); // feet stay tucked away

      const own = peekLayout(edge, W, H, cw, ch, { x: 900, y: 500 }, true);
      const ownRec = recordCtx();
      drawFrame(ownRec.ctx, sprite, 0, cw, ch, own.facing < 0, own.rotate);
      const ownScreen = (u: number, v: number) => { const [px, py] = ownRec.at(u, v); return [own.x - cw / 2 + px, own.y - ch + py]; };
      expect(onScreen(ownScreen(0.5, 0)), `${edge}:own head`).toBe(true); // head
      expect(onScreen(ownScreen(0.5, 1)), `${edge}:own feet`).toBe(true); // flush on border
    }
  });
});
