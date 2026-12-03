import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Caption } from "../components/Caption";
import { ClipPlayer, clipRate } from "../components/ClipPlayer";
import { DeviceFrame } from "../components/DeviceFrame";
import {
  CaptionSlot,
  DeviceSlot,
  LightBackdrop,
  portraitShift,
  tabletWidth,
  type SceneProps,
} from "../components/Stage";
import { TapCursor } from "../components/TapCursor";
import { sceneFrames } from "../audio";
import { Sfx } from "../components/Sfx";
import { copy } from "../copy";
import { captionAt } from "../timeline";
import { textEasing } from "../theme";

/** Scene 3 lasts 11 beats (5.8 s). */
export const MATERIAS_FRAMES = sceneFrames(2);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** In the clip: "Matérias" is tapped 1.75 s in; the menu item and the Anatomia card (share of the screen). */
const TAP_AT_S = 1.75;
const MENU = { x: 0.076, y: 0.185 };
const CARD = { x: 0.34, y: 0.36 };

/** The tilted iPad: Início, the tap on "Matérias", the grid of subjects, a soft zoom on a card. */
export const Materias: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const width = tabletWidth(layout);
  const innerW = width * (1 - 0.056);
  const innerH = (innerW * 834) / 1194;
  const clipFrames = MATERIAS_FRAMES - 10;
  const rate = clipRate(lang, "03-materias-ipad", clipFrames, fps);
  const tapFrame = Math.round((TAP_AT_S / rate) * fps);
  const enter = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 30,
  });
  const zoom = interpolate(frame, [125, 170], [1, 1.32], {
    ...clamp,
    easing: textEasing,
  });

  return (
    <LightBackdrop>
      <DeviceSlot layout={layout}>
        <div
          style={{
            translate: `${portraitShift(layout, 0.38)}px ${(1 - enter) * 140}px`,
            opacity: enter,
            rotate: `x ${interpolate(frame, [0, MATERIAS_FRAMES], [9, 4])}deg`,
            transformStyle: "preserve-3d",
          }}
        >
          <div
            style={{
              rotate: `y ${interpolate(frame, [0, MATERIAS_FRAMES], [-12, -5])}deg`,
            }}
          >
            <DeviceFrame kind="ipad" width={width}>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  scale: zoom,
                  transformOrigin: `${CARD.x * 100}% ${CARD.y * 100}%`,
                }}
              >
                <ClipPlayer
                  lang={lang}
                  name="03-materias-ipad"
                  frames={clipFrames}
                />
                <TapCursor
                  x={MENU.x * innerW}
                  y={MENU.y * innerH}
                  at={tapFrame}
                  size={width * 0.045}
                />
              </div>
            </DeviceFrame>
          </div>
        </div>
      </DeviceSlot>
      <Sfx kind="tap" at={tapFrame} />
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].subjects}
          layout={layout}
          from={captionAt(2)}
          until={MATERIAS_FRAMES + 6}
          color="celeste"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
