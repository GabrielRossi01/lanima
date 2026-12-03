import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { textEasing } from "../theme";

/**
 * A finger's touch, drawn in the video (section 3.4: timing changes without recording again): a
 * soft circle comes in, presses at `at`, and a ripple spreads.
 */
export const TapCursor: React.FC<{
  x: number;
  y: number;
  at: number;
  size?: number;
}> = ({ x, y, at, size = 56 }) => {
  const frame = useCurrentFrame();
  const clamp = {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  } as const;
  const visible = interpolate(
    frame,
    [at - 14, at - 6, at + 10, at + 18],
    [0, 1, 1, 0],
    clamp,
  );
  const press = interpolate(frame, [at - 3, at, at + 4], [1, 0.78, 1], clamp);
  const ripple = interpolate(frame, [at, at + 16], [0, 1], {
    ...clamp,
    easing: textEasing,
  });
  return (
    <div
      style={{ position: "absolute", left: x, top: y, pointerEvents: "none" }}
    >
      <div
        style={{
          position: "absolute",
          width: size * 2.6,
          height: size * 2.6,
          left: -size * 1.3,
          top: -size * 1.3,
          borderRadius: "50%",
          border: "3px solid rgba(255,255,255,0.9)",
          boxShadow: "0 0 0 2px rgba(31,42,51,0.25)",
          opacity: frame >= at ? (1 - ripple) * 0.9 : 0,
          scale: 0.4 + ripple * 0.6,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: size,
          height: size,
          left: -size / 2,
          top: -size / 2,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.55)",
          border: "2px solid rgba(255,255,255,0.95)",
          boxShadow: "0 4px 14px rgba(20,27,33,0.35)",
          opacity: visible,
          scale: press,
        }}
      />
    </div>
  );
};
