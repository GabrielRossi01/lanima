import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Caption } from "../components/Caption";
import { DarkBackdrop } from "../components/DarkBackdrop";
import { LanimaLogo } from "../components/LanimaLogo";
import type { SceneProps } from "../components/Stage";
import { sceneFrames } from "../audio";
import { copy } from "../copy";
import { cimento, fonts, marker, textEasing } from "../theme";
import { captionAt, TAGLINE_AT } from "../timeline";

/** Scene 10 lasts 10 beats (5.2 s): it starts on the break, and the CTA lands on the phrase at beat 100. */
export const ENCERRAMENTO_FRAMES = sceneFrames(9);

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

type EncerramentoProps = SceneProps & {
  /** When the call to action comes in, and how long the card lasts (the teaser's is shorter). */
  ctaAt?: number;
  frames?: number;
};

/** The full logo on the GitHub card's dark dotted background, the line under it and the call to action. */
export const Encerramento: React.FC<EncerramentoProps> = ({
  lang,
  layout,
  ctaAt = captionAt(9),
  frames = ENCERRAMENTO_FRAMES,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const portrait = layout === "portrait";
  const logo = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 30,
  });
  const tag = interpolate(frame, [TAGLINE_AT, TAGLINE_AT + 14], [0, 1], {
    ...clamp,
    easing: textEasing,
  });
  // Everything fades out with the music at the end.
  const out = interpolate(frame, [frames - 20, frames], [1, 0], clamp);
  return (
    <DarkBackdrop>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: portrait ? 56 : 40,
          opacity: out,
        }}
      >
        <div
          style={{ opacity: logo, scale: interpolate(logo, [0, 1], [0.92, 1]) }}
        >
          <LanimaLogo size={portrait ? 130 : 150} onDark />
        </div>
        <div
          style={{
            fontFamily: fonts.text,
            fontWeight: 600,
            fontSize: portrait ? 34 : 30,
            letterSpacing: portrait ? 6 : 6,
            textTransform: "uppercase",
            color: cimento[300],
            opacity: tag,
            translate: `0px ${(1 - tag) * 16}px`,
            textAlign: "center",
          }}
        >
          {copy[lang].tagline.split(" · ").map((part, i, all) => (
            <React.Fragment key={part}>
              {part}
              {i < all.length - 1 && (
                <span style={{ color: marker.amarelo }}> · </span>
              )}
            </React.Fragment>
          ))}
        </div>
        <div style={{ marginTop: portrait ? 40 : 16 }}>
          <Caption
            caption={copy[lang].cta}
            layout={layout}
            from={ctaAt}
            until={frames + 30}
            variant="title"
            onDark
          />
        </div>
      </AbsoluteFill>
    </DarkBackdrop>
  );
};
