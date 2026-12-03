import { Video } from "@remotion/media";
import React from "react";
import { staticFile, useVideoConfig } from "remotion";
import clips from "../clips.json";
import type { Lang } from "../copy";

export type ClipName = keyof (typeof clips)["pt"];

/** How fast a clip must play to last `frames` (the cut is the same in both languages). */
export function clipRate(
  lang: Lang,
  name: ClipName,
  frames: number,
  fps: number,
  from = 0,
  to?: number,
): number {
  const length = (to ?? clips[lang][name]) - from;
  return length / (frames / fps);
}

interface ClipPlayerProps {
  lang: Lang;
  name: ClipName;
  /** How long it shows, in frames: the clip is sped up or slowed down to fill it. */
  frames: number;
  /** Seconds of the clip to show (default: all). */
  from?: number;
  to?: number;
  style?: React.CSSProperties;
}

/** A captured clip of the app (public/clips/<lang>), muted, fitted to its time on screen. */
export const ClipPlayer: React.FC<ClipPlayerProps> = ({
  lang,
  name,
  frames,
  from = 0,
  to,
  style,
}) => {
  const { fps } = useVideoConfig();
  const rate = clipRate(lang, name, frames, fps, from, to);
  return (
    <Video
      src={staticFile(`clips/${lang}/${name}.mp4`)}
      muted
      playbackRate={rate}
      trimBefore={Math.round(from * fps)}
      objectFit="cover"
      style={{ width: "100%", height: "100%", display: "block", ...style }}
    />
  );
};
