import { Audio } from "@remotion/media";
import React from "react";
import { Sequence } from "remotion";
import { SFX } from "../audio";

/** A short sound effect that plays at frame `at` of the scene (section 6: discreet, under the music). */
export const Sfx: React.FC<{
  kind: keyof typeof SFX;
  at: number;
  volume?: number;
}> = ({ kind, at, volume }) => (
  <Sequence from={at} durationInFrames={20} layout="none" name={`SFX ${kind}`}>
    <Audio src={SFX[kind].src} volume={volume ?? SFX[kind].volume} />
  </Sequence>
);
