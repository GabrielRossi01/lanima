import { Audio } from "@remotion/media";
import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { FPS, TRACK, TRACK_START } from "../audio";

/**
 * The track, from TRACK_START (plus `offset` frames: the teaser starts later in it): 0.5 s fade-in,
 * 1.5 s fade-out at the end (section 6).
 */
export const Soundtrack: React.FC<{ frames: number; offset?: number }> = ({
  frames,
  offset = 0,
}) => {
  const frame = useCurrentFrame();
  const volume = interpolate(
    frame,
    [0, FPS * 0.5, frames - FPS * 1.5, frames],
    [0, 0.85, 0.85, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return (
    <Audio src={TRACK} trimBefore={TRACK_START + offset} volume={volume} />
  );
};
