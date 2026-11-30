import type { Layer } from "@/lib/atlas/model";

/**
 * The converted Z-Anatomy models (public/atlas, made by scripts/atlas): one .glb per body layer, one
 * node per structure and side ("femur@l" is the body's left, "femur@r" its right; "cranio" is one
 * piece), plus "contexto" (the rest of the skeleton: hands, feet, teeth…, shown but not touchable).
 * Meters, y up, feet at 0, facing +z: the stand-ins' space (scene-parts.ts).
 */

export type BodyLayer = Extract<Layer, "ossos" | "musculos">;

/** Bumped when the models change: a new URL, so the service worker's copy is never stale. */
export const MODEL_VERSION = 1;
export const modelUrl = (layer: BodyLayer) => `/atlas/${layer}.glb?v=${MODEL_VERSION}`;

export const CONTEXT_NODE = "contexto";

/** "femur@l" → femur, left. three.js keeps "@" and "-" in node names. */
export function parseNodeName(name: string): { id: string; side: "l" | "r" | null } {
  const [id, side] = name.split("@");
  return { id, side: side === "l" || side === "r" ? side : null };
}

export interface Box {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

/**
 * Where a structure's label goes on the real model: on its right-hand copy (the screen's left, away
 * from the side buttons) or on the single piece, at its middle height and just in front of its
 * surface; one in the middle of the body (skull, spine) gets its point a little left of center.
 */
export function labelPoint(boxes: readonly { side: "l" | "r" | null; box: Box }[]): [number, number, number] | null {
  const chosen = boxes.find((b) => b.side === "r") ?? boxes.find((b) => b.side === null) ?? boxes[0];
  if (!chosen) return null;
  const { min, max } = chosen.box;
  const cx = (min[0] + max[0]) / 2;
  const cy = (min[1] + max[1]) / 2;
  return [-Math.max(Math.abs(cx), 0.06), cy, max[2] + 0.02];
}
