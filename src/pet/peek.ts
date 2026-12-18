import type { PeekEdge } from "../shared/types";

/** Dock + draw params for peek mode. Feet-centre (x,y); rotate = quarter-turns CW from bottom-authored art. */
export interface PeekLayout {
  x: number;
  y: number;
  facing: 1 | -1;
  /** 0–3 quarter-turns clockwise; head should face into the desktop. */
  rotate: number;
}

/** ~40% of the sprite stays on-screen (same tuck as the old right-edge peek). */
const TUCK = 0.1;

/**
 * Peek art is authored peeking up from the bottom of the frame (head toward the top of the cell).
 * rotate is clockwise quarter-turns so the head faces into the desktop for each edge.
 */
export function peekLayout(edge: PeekEdge, W: number, H: number, cw: number, ch: number, free: { x: number; y: number }): PeekLayout {
  switch (edge) {
    case "left":
      return { x: -cw * TUCK, y: free.y, facing: 1, rotate: 1 };
    case "top":
      return { x: free.x, y: ch * 0.4, facing: 1, rotate: 2 };
    case "bottom":
      return { x: free.x, y: H + ch * 0.6, facing: 1, rotate: 0 };
    case "right":
    default:
      return { x: W + cw * TUCK, y: free.y, facing: -1, rotate: 3 };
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
  switch (edge) {
    case "left":
      return { x: cw / 2 + 12, y: free.y, facing: 1 };
    case "top":
      return { x: free.x, y: ch + 12, facing: 1 };
    case "bottom":
      return { x: free.x, y: H - 12, facing: 1 };
    case "right":
    default:
      return { x: W - cw / 2 - 12, y: free.y, facing: -1 };
  }
}
