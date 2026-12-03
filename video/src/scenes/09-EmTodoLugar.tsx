import React from "react";
import {
  AbsoluteFill,
  Img,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Caption } from "../components/Caption";
import {
  DeviceFrame,
  deviceHeight,
  type DeviceKind,
} from "../components/DeviceFrame";
import {
  CaptionSlot,
  LightBackdrop,
  type SceneProps,
} from "../components/Stage";
import { sceneFrames } from "../audio";
import { copy } from "../copy";
import { captionAt } from "../timeline";

/** Scene 9 lasts 8 beats (4.2 s). */
export const TODO_LUGAR_FRAMES = sceneFrames(8);

interface Placed {
  kind: DeviceKind;
  shot: string;
  width: number;
  /** Center, in px of the frame. */
  x: number;
  y: number;
  rotate: number;
  delay: number;
  z: number;
}

const LANDSCAPE: Placed[] = [
  {
    kind: "laptop",
    shot: "desktop",
    width: 860,
    x: 960,
    y: 430,
    rotate: 0,
    delay: 0,
    z: 1,
  },
  {
    kind: "galaxy",
    shot: "galaxy",
    width: 600,
    x: 470,
    y: 540,
    rotate: -7,
    delay: 5,
    z: 2,
  },
  {
    kind: "ipad",
    shot: "ipad",
    width: 580,
    x: 1450,
    y: 545,
    rotate: 7,
    delay: 10,
    z: 2,
  },
  {
    kind: "iphone",
    shot: "iphone",
    width: 210,
    x: 1080,
    y: 610,
    rotate: 4,
    delay: 15,
    z: 3,
  },
];
const PORTRAIT: Placed[] = [
  {
    kind: "laptop",
    shot: "desktop",
    width: 820,
    x: 540,
    y: 560,
    rotate: 0,
    delay: 0,
    z: 1,
  },
  {
    kind: "galaxy",
    shot: "galaxy",
    width: 560,
    x: 330,
    y: 980,
    rotate: -6,
    delay: 5,
    z: 2,
  },
  {
    kind: "ipad",
    shot: "ipad",
    width: 540,
    x: 760,
    y: 1020,
    rotate: 6,
    delay: 10,
    z: 2,
  },
  {
    kind: "iphone",
    shot: "iphone",
    width: 230,
    x: 560,
    y: 1130,
    rotate: 3,
    delay: 15,
    z: 3,
  },
];

/** Galaxy Tab, iPad, iPhone and a laptop come in like a fan, the same app open on each. */
export const EmTodoLugar: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const placed = layout === "portrait" ? PORTRAIT : LANDSCAPE;
  return (
    <LightBackdrop>
      <AbsoluteFill>
        {placed.map((p) => {
          const s = spring({
            frame: frame - p.delay,
            fps,
            config: { damping: 200 },
            durationInFrames: 26,
          });
          const h = deviceHeight(p.kind, p.width);
          return (
            <div
              key={p.kind}
              style={{
                position: "absolute",
                left: p.x - p.width / 2,
                top: p.y - h / 2,
                zIndex: p.z,
                opacity: s,
                translate: `0px ${(1 - s) * 160}px`,
                rotate: `${p.rotate * s}deg`,
              }}
            >
              <DeviceFrame kind={p.kind} width={p.width}>
                <Img
                  src={staticFile(
                    `clips/${lang}/shots/09-inicio-${p.shot}-inicio.png`,
                  )}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "top",
                  }}
                />
              </DeviceFrame>
            </div>
          );
        })}
      </AbsoluteFill>
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].everywhere}
          layout={layout}
          from={captionAt(8)}
          until={TODO_LUGAR_FRAMES + 6}
          color="amarelo"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
