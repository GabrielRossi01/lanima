import React from "react";
import { AbsoluteFill } from "remotion";
import { cimento, neutral, type Layout } from "../theme";

/** What every scene receives (section 1: one source of scenes for both formats and languages). */
// A type (not an interface): compositions take props as a plain record.
export type SceneProps = {
  lang: import("../copy").Lang;
  layout: Layout;
};

/** The light background of the product scenes: the app's page tone with a soft light and dots. */
export const LightBackdrop: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 38%, ${cimento[50]} 0%, ${neutral.page} 55%, ${neutral.subtle} 100%)`,
    }}
  >
    <AbsoluteFill
      style={{
        backgroundImage: `radial-gradient(rgba(46,64,77,0.07) 1.5px, transparent 1.5px)`,
        backgroundSize: "33px 33px",
      }}
    />
    {children}
  </AbsoluteFill>
);

/**
 * Where the caption sits: near the bottom in 16:9; in 9:16, above the bottom 20% that the
 * networks' buttons cover.
 */
export const CaptionSlot: React.FC<{
  layout: Layout;
  children: React.ReactNode;
}> = ({ layout, children }) => (
  <AbsoluteFill
    style={{
      justifyContent: "flex-end",
      alignItems: "center",
      paddingBottom: layout === "portrait" ? 1920 * 0.2 + 30 : 64,
      paddingLeft: 60,
      paddingRight: 60,
      pointerEvents: "none",
    }}
  >
    {children}
  </AbsoluteFill>
);

/**
 * Where the device sits: above the caption. In 9:16 it stays below the top 15% and above the
 * caption.
 */
export const DeviceSlot: React.FC<{
  layout: Layout;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ layout, children, style }) => (
  <AbsoluteFill
    style={{
      alignItems: "center",
      justifyContent: "center",
      paddingTop: layout === "portrait" ? 1920 * 0.15 : 40,
      paddingBottom: layout === "portrait" ? 1920 * 0.2 + 260 : 190,
      perspective: 2400,
      ...style,
    }}
  >
    {children}
  </AbsoluteFill>
);

/** The tablet's width in each format: in 9:16 it is bigger than the frame (section 1). */
export const tabletWidth = (layout: Layout) =>
  layout === "portrait" ? 1560 : 1240;

/**
 * In 9:16 the tablet overflows the frame: it slides so `focusX` (share of its screen) sits in the
 * middle. In 16:9 it stays centered.
 */
export function portraitShift(layout: Layout, focusX: number): number {
  if (layout !== "portrait") return 0;
  const width = tabletWidth(layout);
  return (0.5 - focusX) * width;
}
