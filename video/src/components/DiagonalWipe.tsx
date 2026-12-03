import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cimento } from "../theme";

/**
 * The diagonal wipe (section 5): an azul cimento band crosses the frame and covers the cut at its
 * middle frame. Place it in a Sequence that starts `half` frames before the cut.
 */
export const DiagonalWipe: React.FC<{ half?: number; color?: string }> = ({
  half = 8,
  color = cimento[600],
}) => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, half, half * 2], [-170, 0, 170], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => t * t * (3 - 2 * t),
  });
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: "-30%",
          bottom: "-30%",
          left: "-40%",
          width: "180%",
          background: `linear-gradient(90deg, ${cimento[400]} 0%, ${color} 12%, ${color} 88%, ${cimento[400]} 100%)`,
          transform: `translateX(${x}%) skewX(-18deg)`,
        }}
      />
    </AbsoluteFill>
  );
};
