import React from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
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
import { beatInScene, sceneFrames } from "../audio";
import { copy, type Lang } from "../copy";
import { captionAt } from "../timeline";
import { cimento, fonts, textEasing, white } from "../theme";

/**
 * Scene 4 lasts 17 beats (8.9 s), cut on the beat: the PDF (6 beats), the summary (5), the quiz's
 * levels (6).
 */
export const ESTUDO_FRAMES = sceneFrames(3);
const PDF = { from: 0, frames: beatInScene(3, 30) };
const SUMMARY = {
  from: beatInScene(3, 30),
  frames: beatInScene(3, 35) - beatInScene(3, 30),
};
const QUIZ = {
  from: beatInScene(3, 35),
  frames: ESTUDO_FRAMES - beatInScene(3, 35),
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** A page with "PDF" on it, falling into the tablet. */
const FallingPdf: React.FC<{ width: number }> = ({ width }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fall = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120 },
    durationInFrames: 22,
  });
  const into = interpolate(frame, [20, 30], [1, 0.4], {
    ...clamp,
    easing: textEasing,
  });
  const w = width * 0.16;
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: w,
          height: w * 1.3,
          borderRadius: w * 0.06,
          background: white,
          boxShadow: "0 20px 50px -10px rgba(20,27,33,0.45)",
          translate: `0px ${(1 - fall) * -width * 0.55}px`,
          rotate: `${(1 - fall) * -14}deg`,
          scale: into,
          opacity: interpolate(frame, [24, 32], [1, 0], clamp),
          display: "flex",
          flexDirection: "column",
          gap: w * 0.07,
          padding: w * 0.12,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            alignSelf: "flex-start",
            padding: `${w * 0.03}px ${w * 0.07}px`,
            borderRadius: w * 0.04,
            background: cimento[700],
            color: white,
            fontFamily: fonts.text,
            fontWeight: 700,
            fontSize: w * 0.13,
          }}
        >
          PDF
        </div>
        {[0.9, 0.75, 0.85, 0.6, 0.8].map((l, i) => (
          <div
            key={i}
            style={{
              height: w * 0.05,
              width: `${l * 100}%`,
              borderRadius: 99,
              background: cimento[100],
            }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** "Lendo página 3 de 12…": the app's progress, drawn over the upload (the app reads too fast to film it). */
const ReadingBar: React.FC<{ lang: Lang; width: number }> = ({
  lang,
  width,
}) => {
  const frame = useCurrentFrame();
  const page = Math.max(
    1,
    Math.min(12, Math.round(interpolate(frame, [28, 82], [1, 12], clamp))),
  );
  const progress = interpolate(frame, [28, 82], [0.06, 1], clamp);
  const visible = interpolate(frame, [24, 30, 84, 90], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: width * 0.06,
      }}
    >
      <div
        style={{
          width: width * 0.46,
          padding: `${width * 0.016}px ${width * 0.022}px`,
          borderRadius: width * 0.02,
          background: white,
          boxShadow: "0 12px 30px -8px rgba(20,27,33,0.3)",
          opacity: visible,
          translate: `0px ${(1 - visible) * 20}px`,
          fontFamily: fonts.text,
        }}
      >
        <div
          style={{
            fontSize: width * 0.019,
            fontWeight: 600,
            color: cimento[900],
          }}
        >
          {copy[lang].labels.reading(page, 12)}
        </div>
        <div
          style={{
            marginTop: width * 0.01,
            height: width * 0.007,
            borderRadius: 99,
            background: "#ECEEED",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progress * 100}%`,
              borderRadius: 99,
              background: cimento[500],
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Estudo: React.FC<SceneProps> = ({ lang, layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const width = tabletWidth(layout);
  const enter = spring({
    frame,
    fps,
    config: { damping: 200 },
    durationInFrames: 24,
  });
  /** A short crossfade between the three clips. */
  const fadeIn = (start: number) =>
    interpolate(frame, [start, start + 8], [0, 1], clamp);

  return (
    <LightBackdrop>
      <DeviceSlot layout={layout}>
        <div
          style={{
            opacity: enter,
            scale: interpolate(enter, [0, 1], [0.94, 1]),
            translate: `${portraitShift(layout, 0.55)}px 0px`,
            rotate: `y ${interpolate(frame, [0, ESTUDO_FRAMES], [8, 3])}deg`,
          }}
        >
          <DeviceFrame kind="ipad" width={width}>
            <Sequence
              from={PDF.from}
              durationInFrames={PDF.frames + 8}
              layout="none"
            >
              <AbsoluteFill>
                <ClipPlayer
                  lang={lang}
                  name="04a-envio-ipad"
                  frames={PDF.frames + 8}
                />
              </AbsoluteFill>
              <ReadingBar lang={lang} width={width} />
            </Sequence>
            <Sequence
              from={SUMMARY.from}
              durationInFrames={SUMMARY.frames + 8}
              layout="none"
            >
              <AbsoluteFill style={{ opacity: fadeIn(SUMMARY.from) }}>
                <ClipPlayer
                  lang={lang}
                  name="04b-resumo-ipad"
                  frames={SUMMARY.frames + 8}
                />
              </AbsoluteFill>
            </Sequence>
            <Sequence
              from={QUIZ.from}
              durationInFrames={QUIZ.frames}
              layout="none"
            >
              <AbsoluteFill style={{ opacity: fadeIn(QUIZ.from) }}>
                <ClipPlayer
                  lang={lang}
                  name="04c-config-ipad"
                  frames={QUIZ.frames}
                />
              </AbsoluteFill>
            </Sequence>
          </DeviceFrame>
        </div>
        <Sequence from={PDF.from} durationInFrames={34} layout="none">
          <FallingPdf width={width} />
        </Sequence>
      </DeviceSlot>
      <CaptionSlot layout={layout}>
        <Caption
          caption={copy[lang].study}
          layout={layout}
          from={captionAt(3)}
          until={ESTUDO_FRAMES + 6}
          color="rosa"
        />
      </CaptionSlot>
    </LightBackdrop>
  );
};
