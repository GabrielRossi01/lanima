import React from "react";
import { cimento, shadow } from "../theme";

/**
 * A device drawn in code (section 3.5): a rounded frame in the brand's dark tones around the app's
 * screen. No maker's marks, no fake status bar.
 */

export type DeviceKind = "ipad" | "galaxy" | "iphone" | "laptop";

/** The screen's CSS size in the captures (its aspect ratio). */
export const SCREEN: Record<DeviceKind, { w: number; h: number }> = {
  ipad: { w: 1194, h: 834 },
  galaxy: { w: 1280, h: 800 },
  iphone: { w: 393, h: 852 },
  laptop: { w: 1440, h: 900 },
};

/** Frame thickness and screen corners, as a share of the device's width. */
const BEZEL: Record<
  DeviceKind,
  { bezel: number; radius: number; screenRadius: number }
> = {
  ipad: { bezel: 0.028, radius: 0.055, screenRadius: 0.03 },
  galaxy: { bezel: 0.024, radius: 0.045, screenRadius: 0.022 },
  iphone: { bezel: 0.045, radius: 0.16, screenRadius: 0.13 },
  laptop: { bezel: 0.018, radius: 0.025, screenRadius: 0.01 },
};

interface DeviceFrameProps {
  kind: DeviceKind;
  /** The device's outer width, in px. */
  width: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

export const DeviceFrame: React.FC<DeviceFrameProps> = ({
  kind,
  width,
  children,
  style,
}) => {
  const screen = SCREEN[kind];
  const b = BEZEL[kind];
  const bezel = width * b.bezel;
  const innerW = width - bezel * 2;
  const innerH = (innerW * screen.h) / screen.w;
  const body = (
    <div
      style={{
        width,
        height: innerH + bezel * 2,
        padding: bezel,
        boxSizing: "border-box",
        borderRadius: width * b.radius,
        background: `linear-gradient(145deg, ${cimento[700]} 0%, ${cimento[900]} 55%, ${cimento[950]} 100%)`,
        boxShadow: `${shadow.device}, inset 0 0 0 1.5px rgba(255,255,255,0.08)`,
        ...(kind === "laptop" ? {} : style),
      }}
    >
      <div
        style={{
          width: innerW,
          height: innerH,
          borderRadius: width * b.screenRadius,
          overflow: "hidden",
          background: "#F5F6F5",
          position: "relative",
        }}
      >
        {children}
      </div>
    </div>
  );
  if (kind !== "laptop") return body;
  // The laptop: the screen above a thin base.
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        ...style,
      }}
    >
      {body}
      <div
        style={{
          width: width * 1.14,
          height: width * 0.03,
          marginTop: -2,
          borderRadius: `0 0 ${width * 0.04}px ${width * 0.04}px`,
          background: `linear-gradient(180deg, ${cimento[600]} 0%, ${cimento[800]} 100%)`,
          boxShadow: shadow.device,
        }}
      />
    </div>
  );
};

/** The device's outer height for a width. */
export function deviceHeight(kind: DeviceKind, width: number): number {
  const b = BEZEL[kind];
  const bezel = width * b.bezel;
  const innerW = width - bezel * 2;
  return (
    (innerW * SCREEN[kind].h) / SCREEN[kind].w +
    bezel * 2 +
    (kind === "laptop" ? width * 0.03 : 0)
  );
}
