import type { PeekEdge } from "../shared/types";

/** Dock + draw params for peek mode. Feet-centre (x,y); rotate = quarter-turns CW from bottom-authored art. */
export interface PeekLayout {
  x: number;
  y: number;
  facing: 1 | -1;
  /** 0–3 quarter-turns clockwise; head should face into the desktop. */
  rotate: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Peek art is authored peeking up from the bottom of the frame (head toward the top of the cell).
 * rotate is clockwise quarter-turns so the head faces into the desktop for each edge.
 * When `hasOwnPeek` is true, the cell sits flush against the edge (0% tucked off-screen) so
 * already-cropped peek art is not double-tucked off-screen. Otherwise (sit fallback) 35% is tucked.
 */
export function peekLayout(
  edge: PeekEdge, W: number, H: number, cw: number, ch: number,
  free: { x: number; y: number }, hasOwnPeek = false,
): PeekLayout {
  const fx = clamp(free.x, cw / 2, W - cw / 2);
  const fy = clamp(free.y, ch, H);
  const tuck = hasOwnPeek ? 0 : 0.35;
  switch (edge) {
    case "left":
      return { x: cw * (0.5 - tuck), y: fy, facing: 1, rotate: 1 };
    case "top":
      return { x: fx, y: ch * (1 - tuck), facing: 1, rotate: 2 };
    case "bottom":
      return { x: fx, y: H + ch * tuck, facing: 1, rotate: 0 };
    case "right":
    default:
      return { x: W - cw * (0.5 - tuck), y: fy, facing: -1, rotate: 3 };
  }
}

/** Clamp for peek mode: the free range on both axes, widened so the dock point itself stays reachable. */
export function peekClamp(d: { x: number; y: number }, W: number, H: number, cw: number, ch: number, x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(Math.max(x, Math.min(cw / 2, d.x)), Math.max(W - cw / 2, d.x)),
    y: Math.min(Math.max(y, Math.min(ch, d.y)), Math.max(H, d.y)),
  };
}

/** Interior point used when coming out for a reminder, still near the docked edge. */
export function peekComeOut(edge: PeekEdge, W: number, H: number, cw: number, ch: number, free: { x: number; y: number }): { x: number; y: number; facing: 1 | -1 } {
  const fx = clamp(free.x, cw / 2, W - cw / 2);
  const fy = clamp(free.y, ch, H);
  switch (edge) {
    case "left":
      return { x: cw / 2 + 12, y: fy, facing: 1 };
    case "top":
      return { x: fx, y: ch + 12, facing: 1 };
    case "bottom":
      return { x: fx, y: H - 12, facing: 1 };
    case "right":
    default:
      return { x: W - cw / 2 - 12, y: fy, facing: -1 };
  }
}
