"use client";

import { create } from "zustand";
import { colorsFor, type InkColor, type InkTool } from "@/lib/ink/strokes";

/**
 * The notebook's tools (section 7.2), remembered on this device: tool, the color and thickness of
 * each writing tool, the eraser's mode, and "Desenhar com o dedo". Pen and pencil have their own
 * colors and the highlighter its own: picking a color never changes the tool.
 */

/** "selecionar": tap to select (and delete) a stroke, picture or text box; drag to move; a loop on empty paper selects many. */
export type Tool = "selecionar" | InkTool | "borracha" | "texto";
export type SizeLevel = 0 | 1 | 2;
/** Whole strokes, or only what the eraser passes over. */
export type EraserMode = "traco" | "area";

/** The eraser by area, in page units (about a fingertip on a tablet at 100%). */
export const ERASER_RADIUS = 14;
/** The eraser by stroke reaches this far around the pen. */
export const ERASER_REACH = 6;

export function isInkTool(tool: Tool): tool is InkTool {
  return tool === "caneta" || tool === "lapis" || tool === "marca_texto";
}

interface ToolState {
  tool: Tool;
  /** The last writing tool: picking a color while selecting or erasing goes back to it. */
  lastInk: InkTool;
  colors: Record<InkTool, InkColor>;
  sizes: Record<InkTool, SizeLevel>;
  eraser: EraserMode;
  /** null: not chosen yet (on by default on phones, off on tablets). */
  fingerDraws: boolean | null;
}

const STORAGE_KEY = "lanima:caderno:ferramentas";
const TOOLS: readonly Tool[] = ["selecionar", "caneta", "lapis", "marca_texto", "borracha", "texto"];
const INK_TOOLS: readonly InkTool[] = ["caneta", "lapis", "marca_texto"];

const DEFAULTS: ToolState = {
  tool: "caneta",
  lastInk: "caneta",
  colors: { caneta: "grafite", lapis: "grafite", marca_texto: "amarelo" },
  sizes: { caneta: 1, lapis: 1, marca_texto: 1 },
  eraser: "traco",
  fingerDraws: null,
};

/** A saved color that isn't one of the tool's (an older version let a pen use a pastel) goes back to its first. */
function colorOf(tool: InkTool, saved: unknown): InkColor {
  const options = colorsFor(tool);
  return typeof saved === "string" && options.includes(saved as InkColor) ? (saved as InkColor) : options[0];
}

function load(): ToolState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as
      (Omit<Partial<ToolState>, "tool"> & { tool?: string; penTool?: string }) | null;
    if (!saved) return DEFAULTS;
    // "laco" was the selection tool before "selecionar".
    const tool = saved.tool === "laco" ? "selecionar" : saved.tool;
    const lastInk = INK_TOOLS.find((t) => t === (saved.lastInk ?? saved.penTool)) ?? DEFAULTS.lastInk;
    return {
      ...DEFAULTS,
      ...saved,
      tool: tool && TOOLS.includes(tool as Tool) ? (tool as Tool) : DEFAULTS.tool,
      lastInk,
      eraser: saved.eraser === "area" ? "area" : "traco",
      colors: {
        caneta: colorOf("caneta", saved.colors?.caneta),
        lapis: colorOf("lapis", saved.colors?.lapis),
        marca_texto: colorOf("marca_texto", saved.colors?.marca_texto),
      },
      sizes: { ...DEFAULTS.sizes, ...saved.sizes },
    };
  } catch {
    return DEFAULTS;
  }
}

export const useTools = create<ToolState & { loaded: boolean }>(() => ({ ...DEFAULTS, loaded: false }));

/** Reads the saved choice once on the device (not during server rendering). */
export function loadTools() {
  if (useTools.getState().loaded) return;
  useTools.setState({ ...load(), loaded: true });
}

function save(patch: Partial<ToolState>) {
  useTools.setState(patch);
  try {
    const { tool, lastInk, colors, sizes, eraser, fingerDraws } = useTools.getState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tool, lastInk, colors, sizes, eraser, fingerDraws }));
  } catch {
    // Storage blocked: the choice lasts for this visit.
  }
}

/** The writing tool whose colors and thickness the toolbar shows (the last one, for the others). */
export function inkToolOf(state: Pick<ToolState, "tool" | "lastInk">): InkTool {
  return isInkTool(state.tool) ? state.tool : state.lastInk;
}

export function pickTool(tool: Tool) {
  save(isInkTool(tool) ? { tool, lastInk: tool } : { tool });
}

/**
 * A color of the writing tool shown on the toolbar. It never changes pen into highlighter; while
 * selecting or erasing, it goes back to that writing tool.
 */
export function pickColor(color: InkColor) {
  const state = useTools.getState();
  const tool = inkToolOf(state);
  if (!colorsFor(tool).includes(color)) return;
  save({ tool, lastInk: tool, colors: { ...state.colors, [tool]: color } });
}

export function pickSize(size: SizeLevel) {
  const state = useTools.getState();
  save({ sizes: { ...state.sizes, [inkToolOf(state)]: size } });
}

export function pickEraser(mode: EraserMode) {
  save({ tool: "borracha", eraser: mode });
}

export function setFingerDraws(on: boolean) {
  save({ fingerDraws: on });
}

/**
 * Phones have no pen: the finger draws unless she turned it off. A phone is a screen whose short
 * side is under 600 px, either way it is held (a Galaxy Tab upright is 640, an iPad 744+).
 */
export function fingerDrawsNow(): boolean {
  const chosen = useTools.getState().fingerDraws;
  if (chosen !== null) return chosen;
  return typeof window !== "undefined" && Math.min(window.screen.width, window.screen.height) < 600;
}
