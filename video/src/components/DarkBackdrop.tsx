import React from "react";
import { AbsoluteFill } from "remotion";
import { cimento } from "../theme";

/**
 * The dark background of the GitHub card: a soft light in the middle, the dot grid and a fixed
 * grain (a seeded SVG noise, ≤ 4%: the same in every render).
 */
export const DarkBackdrop: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 42%, #2A3A47 0%, ${cimento[900]} 45%, ${cimento[950]} 100%)`,
    }}
  >
    <AbsoluteFill
      style={{
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.05) 1.5px, transparent 1.5px)",
        backgroundSize: "33px 33px",
      }}
    />
    <AbsoluteFill style={{ opacity: 0.035, mixBlendMode: "screen" }}>
      <svg width="100%" height="100%" aria-hidden>
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves={2}
            seed={7}
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
    {children}
  </AbsoluteFill>
);
