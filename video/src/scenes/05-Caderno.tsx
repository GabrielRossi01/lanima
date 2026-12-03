import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Caption } from "../components/Caption";
import { ClipPlayer } from "../components/ClipPlayer";
import {
  CaptionSlot,
  LightBackdrop,
  type SceneProps,
} from "../components/Stage";
import { sceneFrames } from "../audio";
import { copy } from "../copy";
import { captionAt } from "../timeline";

/** Scene 5 lasts 11 beats (5.7 s); its last 4 beats are the break before focus mode. */
export const CADERNO_FRAMES = sceneFrames(4);

/** The written words on the page, as a share of the captured screen. */
const WRITING = { x: 0.39, y: 0.36, width: 0.56 };

/** A close-up on the page: the pen writes, the yellow marker sweeps behind, a pink highlight. */
export const Caderno: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const portrait = layout === "portrait";
  const stage = portrait
    ? { w: 1080, h: 1920, cx: 540, cy: 860 }
    : { w: 1920, h: 1080, cx: 960, cy: 470 };
  // The clip is drawn so the writing fills the frame, and drifts slowly closer.
  const fill = portrait ? 1000 : 1700;
  const zoom = interpolate(frame, [0, CADERNO_FRAMES], [1, 1.08]);
  const clipW = (fill / WRITING.width) * zoom;
  const clipH = (clipW * 834) / 1194;

  return (
    <LightBackdrop>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            width: clipW,
            height: clipH,
            left: stage.cx - WRITING.x * clipW,
            top: stage.cy - WRITING.y * clipH,
            borderRadius: 40,
            overflow: "hidden",
            boxShadow: "0 30px 80px -30px rgba(20,27,33,0.45)",
          }}
        >
          <ClipPlayer
            lang={lang}
            name="05-caderno-ipad"
            frames={CADERNO_FRAMES - 6}
          />
        </div>
      </AbsoluteFill>
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].notebook}
          layout={layout}
          from={captionAt(4)}
          until={CADERNO_FRAMES + 6}
          color="amarelo"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
