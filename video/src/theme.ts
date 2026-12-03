import { loadFont as loadDmSans } from "@remotion/google-fonts/DMSans";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { Easing } from "remotion";

/** The Lanima palette (PROMPT_VIDEO_COMERCIAL.md, section 2). Never pure black: "dark" is #141B21. */
export const cimento = {
  50: "#EEF2F5",
  100: "#DCE4EA",
  200: "#C2CFD8",
  300: "#9FB3C0",
  400: "#7E97A7",
  500: "#5D7A8C",
  600: "#4B6577",
  700: "#3E5566",
  800: "#2E404D",
  900: "#1F2A33",
  950: "#141B21",
} as const;

/** The 11 steps, light to dark, as the color sweep shows them. */
export const cimentoScale = Object.values(cimento);

export const neutral = {
  page: "#F5F6F5",
  subtle: "#ECEEED",
  line: "#DDE0E0",
  lineStrong: "#C6CACB",
  text2: "#60676B",
} as const;

export const marker = {
  amarelo: "#F7E38A",
  rosa: "#F6BACB",
  verde: "#BFE5CB",
  celeste: "#B3D8F2",
  lilas: "#D6C8F0",
} as const;

export type MarkerColor = keyof typeof marker;

export const white = "#FFFFFF";

const fraunces = loadFraunces("normal", {
  weights: ["300", "600"],
  subsets: ["latin", "latin-ext"],
});
const dmSans = loadDmSans("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

export const fonts = {
  /** Titles and numbers. */
  display: fraunces.fontFamily,
  /** Interface and captions. */
  text: dmSans.fontFamily,
} as const;

/** Texts ease in like this (section 5). */
export const textEasing = Easing.bezier(0.2, 0.8, 0.2, 1);
/** Strokes being drawn (the brand animation's lm-draw). */
export const drawEasing = Easing.bezier(0.65, 0, 0.35, 1);

export const shadow = {
  device:
    "0 2px 6px rgba(20,27,33,0.25), 0 40px 80px -20px rgba(20,27,33,0.55)",
  tile: "0 1px 2px rgba(0,0,0,0.2), 0 18px 40px -12px rgba(0,0,0,0.5)",
} as const;

export type Layout = "landscape" | "portrait";
