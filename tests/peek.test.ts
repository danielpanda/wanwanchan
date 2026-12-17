import { describe, expect, it } from "vitest";
import { peekComeOut, peekLayout } from "../src/pet/peek";
import { normalizePeekEdge, withDefaults } from "../src/shared/types";

describe("peekLayout", () => {
  const W = 1000, H = 800, cw = 100, ch = 80;
  const free = { x: 500, y: 700 };

  it("docks right with ~40% visible and rotate 3", () => {
    const d = peekLayout("right", W, H, cw, ch, free);
    expect(d.x).toBe(W + cw * 0.1);
    expect(d.y).toBe(free.y);
    expect(d.facing).toBe(-1);
    expect(d.rotate).toBe(3);
    expect(d.x - cw / 2).toBeCloseTo(W - 0.4 * cw);
  });

  it("docks left / top / bottom with head-into-desktop rotates", () => {
    expect(peekLayout("left", W, H, cw, ch, free)).toMatchObject({ x: -cw * 0.1, y: free.y, facing: 1, rotate: 1 });
    expect(peekLayout("top", W, H, cw, ch, free)).toMatchObject({ x: free.x, y: ch * 0.4, rotate: 2 });
    expect(peekLayout("bottom", W, H, cw, ch, free)).toMatchObject({ x: free.x, y: H + ch * 0.6, rotate: 0 });
  });

  it("come-out targets sit on the interior side of each edge", () => {
    expect(peekComeOut("right", W, H, cw, ch, free).x).toBeLessThan(W);
    expect(peekComeOut("left", W, H, cw, ch, free).x).toBeGreaterThan(0);
    expect(peekComeOut("top", W, H, cw, ch, free).y).toBeGreaterThan(ch * 0.4);
    expect(peekComeOut("bottom", W, H, cw, ch, free).y).toBeLessThan(H + ch * 0.6);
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
