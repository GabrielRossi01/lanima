import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Caption } from "../components/Caption";
import { ClipPlayer } from "../components/ClipPlayer";
import { DeviceFrame } from "../components/DeviceFrame";
import {
  CaptionSlot,
  DeviceSlot,
  LightBackdrop,
  portraitShift,
  tabletWidth,
  type SceneProps,
} from "../components/Stage";
import { sceneFrames } from "../audio";
import { Sfx } from "../components/Sfx";
import { copy, type Lang } from "../copy";
import { captionAt } from "../timeline";
import { formatPoints } from "../i18n";
import { cimento, fonts, textEasing, white } from "../theme";

/** Scene 8 lasts 11 beats (5.7 s). */
export const RANKING_FRAMES = sceneFrames(7);
/** A soft tick every 3 frames while the points count up (frames 10 to 58). */
const TICKS = Array.from({ length: 16 }, (_, i) => 10 + i * 3);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * The podium's points in the capture (share of the screen) and their values: the count from 0 is
 * drawn over the app's own numbers, then hands back to them.
 */
const POINTS = [
  { x: 0.465, y: 0.49, value: 62, delay: 6 },
  { x: 0.603, y: 0.456, value: 73, delay: 12 },
  { x: 0.742, y: 0.502, value: 53, delay: 0 },
] as const;
/** Her line ("Você · Maria"), which pulses. */
const ROW = { left: 0.235, right: 0.973, top: 0.665, bottom: 0.737 };

const Count: React.FC<{
  lang: Lang;
  value: number;
  x: number;
  y: number;
  delay: number;
  screenW: number;
}> = ({ lang, value, x, y, delay, screenW }) => {
  const frame = useCurrentFrame();
  const n = Math.round(
    interpolate(frame, [10 + delay, 46 + delay], [0, value], {
      ...clamp,
      easing: textEasing,
    }),
  );
  const fontSize = screenW * (14 / 1194);
  return (
    <div
      style={{
        position: "absolute",
        left: x * screenW,
        top: y,
        translate: "-50% -50%",
        padding: `${fontSize * 0.1}px ${fontSize * 0.5}px`,
        background: white,
        fontFamily: fonts.text,
        fontWeight: 600,
        fontSize,
        color: cimento[700],
        opacity: interpolate(frame, [52 + delay, 58 + delay], [1, 0], clamp),
      }}
    >
      {formatPoints(lang, n)}
    </div>
  );
};

/** The podium, the points counting up, her line pulsing. */
export const Ranking: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const width = tabletWidth(layout);
  const innerW = width * (1 - 0.056);
  const innerH = (innerW * 834) / 1194;
  const enter = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 24,
  });
  const pulse =
    interpolate(frame % 36, [0, 18, 36], [0, 1, 0]) *
    interpolate(frame, [70, 80], [0, 1], clamp);
  return (
    <LightBackdrop>
      <DeviceSlot layout={layout}>
        <div
          style={{
            opacity: enter,
            translate: `${portraitShift(layout, 0.6)}px ${(1 - enter) * 120}px`,
            rotate: `x ${interpolate(frame, [0, RANKING_FRAMES], [6, 2])}deg`,
          }}
        >
          <DeviceFrame kind="ipad" width={width}>
            <ClipPlayer
              lang={lang}
              name="08-ranking-ipad"
              frames={RANKING_FRAMES}
            />
            {POINTS.map((p) => (
              <Count
                key={p.value}
                lang={lang}
                value={p.value}
                x={p.x}
                y={p.y * innerH}
                delay={p.delay}
                screenW={innerW}
              />
            ))}
            <div
              style={{
                position: "absolute",
                left: ROW.left * innerW,
                width: (ROW.right - ROW.left) * innerW,
                top: ROW.top * innerH,
                height: (ROW.bottom - ROW.top) * innerH,
                borderRadius: innerW * 0.012,
                boxShadow: `0 0 0 ${3 + pulse * 5}px rgba(93,122,140,${0.25 + pulse * 0.45})`,
              }}
            />
          </DeviceFrame>
        </div>
      </DeviceSlot>
      {TICKS.map((at) => (
        <Sfx key={at} kind="tick" at={at} />
      ))}
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].group}
          layout={layout}
          from={captionAt(7)}
          until={RANKING_FRAMES + 6}
          color="verde"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
