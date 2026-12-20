import { describe, expect, it } from "vitest";
import { peekClamp, peekComeOut, peekLayout } from "../src/pet/peek";
import { normalizePeekEdge, withDefaults } from "../src/shared/types";

describe("peekLayout", () => {
  const W = 1000, H = 800, cw = 100, ch = 80;
  const free = { x: 500, y: 700 };

  it("docks right with ~65% visible (sit fallback) and rotate 3", () => {
    const d = peekLayout("right", W, H, cw, ch, free, false);
    expect(d.x).toBeCloseTo(W - cw * 0.15);
    expect(d.y).toBe(free.y);
    expect(d.facing).toBe(-1);
    expect(d.rotate).toBe(3);
    expect(d.x - cw / 2).toBeCloseTo(W - 0.65 * cw);
  });

  it("docks flush on all 4 edges when the character has its own peek art", () => {
    expect(peekLayout("left", W, H, cw, ch, free, true)).toMatchObject({ x: cw * 0.5, y: free.y, facing: 1, rotate: 1 });
    expect(peekLayout("right", W, H, cw, ch, free, true)).toMatchObject({ x: W - cw * 0.5, y: free.y, facing: -1, rotate: 3 });
    expect(peekLayout("top", W, H, cw, ch, free, true)).toMatchObject({ x: free.x, y: ch, rotate: 2 });
    expect(peekLayout("bottom", W, H, cw, ch, free, true)).toMatchObject({ x: free.x, y: H, rotate: 0 });
  });

  it("clamps out-of-range free coordinates on all 4 edges", () => {
    const oob = { x: -500, y: 5000 };
    expect(peekLayout("left", W, H, cw, ch, oob, true).y).toBe(H);
    expect(peekLayout("right", W, H, cw, ch, { x: 5000, y: -500 }, true).y).toBe(ch);
    expect(peekLayout("top", W, H, cw, ch, oob, true).x).toBe(cw / 2);
    expect(peekLayout("bottom", W, H, cw, ch, { x: 5000, y: 5000 }, true).x).toBe(W - cw / 2);
    expect(peekComeOut("top", W, H, cw, ch, oob).x).toBe(cw / 2);
    expect(peekComeOut("left", W, H, cw, ch, oob).y).toBe(H);
  });

  it("docks left / top / bottom fallback with head-into-desktop rotates", () => {
    expect(peekLayout("left", W, H, cw, ch, free, false).x).toBeCloseTo(cw * 0.15);
    expect(peekLayout("left", W, H, cw, ch, free, false)).toMatchObject({ y: free.y, facing: 1, rotate: 1 });
    expect(peekLayout("top", W, H, cw, ch, free, false).y).toBeCloseTo(ch * 0.65);
    expect(peekLayout("top", W, H, cw, ch, free, false).rotate).toBe(2);
    expect(peekLayout("bottom", W, H, cw, ch, free, false).y).toBeCloseTo(H + ch * 0.35);
    expect(peekLayout("bottom", W, H, cw, ch, free, false).rotate).toBe(0);
  });

  it("come-out targets sit on the interior side of each edge", () => {
    expect(peekComeOut("right", W, H, cw, ch, free).x).toBeLessThan(W);
    expect(peekComeOut("left", W, H, cw, ch, free).x).toBeGreaterThan(0);
    expect(peekComeOut("top", W, H, cw, ch, free).y).toBeGreaterThan(ch * 0.65);
    expect(peekComeOut("bottom", W, H, cw, ch, free).y).toBeLessThan(H + ch * 0.35);
  });
});

describe("peekClamp", () => {
  const W = 1000, H = 800, cw = 100, ch = 80;

  it("keeps every edge's dock point reachable", () => {
    for (const edge of ["right", "left", "top", "bottom"] as const) {
      const d = peekLayout(edge, W, H, cw, ch, { x: 500, y: 700 });
      expect(peekClamp(d, W, H, cw, ch, d.x, d.y), edge).toEqual({ x: d.x, y: d.y });
    }
  });

  it("clamps on both axes: the docked axis may run past the screen, the other one keeps the free range", () => {
    const right = peekLayout("right", W, H, cw, ch, { x: 500, y: 700 });
    expect(peekClamp(right, W, H, cw, ch, 5000, -5000)).toEqual({ x: right.x, y: ch });
    expect(peekClamp(right, W, H, cw, ch, -5000, 5000)).toEqual({ x: cw / 2, y: H });
    const top = peekLayout("top", W, H, cw, ch, { x: 500, y: 700 });
    expect(peekClamp(top, W, H, cw, ch, -5000, -5000)).toEqual({ x: cw / 2, y: top.y });
    expect(peekClamp(top, W, H, cw, ch, 5000, 5000)).toEqual({ x: W - cw / 2, y: H });
  });
});

describe("peekEdge settings", () => {
  it("normalizes unknown peekEdge to right", () => {
    expect(normalizePeekEdge("nope")).toBe("right");
    expect(normalizePeekEdge("top")).toBe("top");
    expect(withDefaults({ peekEdge: "left" as const }).peekEdge).toBe("left");
    expect(withDefaults({ peekEdge: "sideways" as never }).peekEdge).toBe("right");
    expect(withDefaults(null).peekEdge).toBe("right");
  });
});
