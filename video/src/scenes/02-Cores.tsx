import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { sceneFrames } from "../audio";
import { Caption } from "../components/Caption";
import type { SceneProps } from "../components/Stage";
import { copy } from "../copy";
import { cimento, cimentoScale, marker, textEasing } from "../theme";
import { captionAt } from "../timeline";

/** Scene 2 lasts 7 beats (3.6 s). */
export const CORES_FRAMES = sceneFrames(1);
/** The sentence comes in half a beat before beat 10 of the video (about 1.8 s on screen). */
const SENTENCE_AT = captionAt(1);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const MARKERS = Object.values(marker);

/** One band of the sweep: drops in, turns into a marker color, then folds away. */
const Band: React.FC<{ i: number; portrait: boolean }> = ({ i, portrait }) => {
  const frame = useCurrentFrame();
  const n = cimentoScale.length;
  const inAt = i * 2;
  const markerAt = 26 + i * 2;
  const outAt = SENTENCE_AT - 8 + Math.abs(i - (n - 1) / 2) * 2;
  const color = MARKERS[i % MARKERS.length];
  const drop = interpolate(frame, [inAt, inAt + 14], [-100, 0], {
    ...clamp,
    easing: textEasing,
  });
  const fold = interpolate(frame, [outAt, outAt + 12], [1, 0], {
    ...clamp,
    easing: textEasing,
  });
  const style: React.CSSProperties = portrait
    ? {
        position: "absolute",
        left: 0,
        right: 0,
        top: `${(i * 100) / n}%`,
        height: `${100 / n + 0.2}%`,
      }
    : {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: `${(i * 100) / n}%`,
        width: `${100 / n + 0.2}%`,
      };
  return (
    <div
      style={{
        ...style,
        overflow: "hidden",
        scale: portrait ? `${fold} 1` : `1 ${fold}`,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: cimentoScale[i],
          translate: portrait ? `${drop}% 0%` : `0% ${drop}%`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: color,
          clipPath: `inset(${interpolate(frame, [markerAt, markerAt + 12], [100, 0], { ...clamp, easing: textEasing })}% 0 0 0)`,
        }}
      />
    </div>
  );
};

/** The 11 steps of azul cimento sweep across, turn into the 5 marker colors and fold into a sentence. */
export const Cores: React.FC<SceneProps> = ({ lang, layout }) => {
  const portrait = layout === "portrait";
  return (
    <AbsoluteFill style={{ background: cimento[950] }}>
      {cimentoScale.map((_, i) => (
        <Band key={i} i={i} portrait={portrait} />
      ))}
      <AbsoluteFill
        style={{ alignItems: "center", justifyContent: "center", padding: 80 }}
      >
        <Caption
          caption={copy[lang].colors}
          layout={layout}
          from={SENTENCE_AT}
          until={CORES_FRAMES + 6}
          variant="title"
          onDark
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
