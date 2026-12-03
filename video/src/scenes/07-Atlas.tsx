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
import { copy } from "../copy";
import { captionAt } from "../timeline";
import { textEasing } from "../theme";

/** Scene 7 lasts 9 beats (4.7 s), from the phrase at beat 68. */
export const ATLAS_FRAMES = sceneFrames(6);

/** The model turns, the femur lights up and its panel slides in; the camera closes in on the model. */
export const Atlas: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const width = tabletWidth(layout);
  const enter = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 24,
  });
  const clamp = {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  } as const;
  return (
    <LightBackdrop>
      <DeviceSlot layout={layout}>
        <div
          style={{
            opacity: enter,
            translate: `${portraitShift(layout, 0.55) + (1 - enter) * 160}px 0px`,
            rotate: `y ${interpolate(frame, [0, ATLAS_FRAMES], [12, 6])}deg`,
          }}
        >
          <DeviceFrame kind="ipad" width={width}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                scale: interpolate(frame, [20, ATLAS_FRAMES], [1, 1.18], {
                  ...clamp,
                  easing: textEasing,
                }),
                transformOrigin: "60% 55%",
              }}
            >
              <ClipPlayer
                lang={lang}
                name="07-atlas-ipad"
                frames={ATLAS_FRAMES}
              />
            </div>
          </DeviceFrame>
        </div>
      </DeviceSlot>
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].atlas}
          layout={layout}
          from={captionAt(6)}
          until={ATLAS_FRAMES + 6}
          color="lilas"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
