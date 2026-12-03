import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { beatInScene, sceneFrames } from "../audio";
import { Caption } from "../components/Caption";
import { ClipPlayer } from "../components/ClipPlayer";
import { CaptionSlot, type SceneProps } from "../components/Stage";
import { copy } from "../copy";
import { captionAt } from "../timeline";
import { cimento } from "../theme";

/**
 * Scene 6 lasts a whole phrase, 16 beats (8.3 s), from beat 52: the track's turn. Its last 4 beats
 * are the next break, the bass drops out under "Deep Focus".
 */
export const FOCO_FRAMES = sceneFrames(5);

/** The three themes in the clip (seconds): Chuva, Lo-fi, Deep Focus, ~3.3 s each. */
const THEMES = [
  { from: 0.2, to: 3.5 },
  { from: 3.8, to: 7.1 },
  { from: 7.4, to: 10.7 },
] as const;
/** Where each theme starts: on beats 52, 57 and 62 of the video. */
const CUTS = [0, beatInScene(5, 57), beatInScene(5, 62), FOCO_FRAMES] as const;

/** The focus timer fills the screen; hard cuts between Rain, Lo-fi and Deep Focus. */
export const Foco: React.FC<SceneProps> = ({ lang, layout }) => (
  <AbsoluteFill style={{ background: cimento[950] }}>
    {THEMES.map((t, i) => (
      <Sequence
        key={i}
        from={CUTS[i]}
        durationInFrames={CUTS[i + 1] - CUTS[i]}
        layout="none"
      >
        <AbsoluteFill>
          <ClipPlayer
            lang={lang}
            name="06-foco-ipad"
            frames={CUTS[i + 1] - CUTS[i]}
            from={t.from}
            to={t.to}
          />
        </AbsoluteFill>
      </Sequence>
    ))}
    {/* A dark fade under the caption: it never sits on the timer's buttons. */}
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, transparent ${layout === "portrait" ? 52 : 62}%, ${cimento[950]}E6 ${layout === "portrait" ? 70 : 84}%)`,
      }}
    />
    <CaptionSlot layout={layout}>
      <Caption
        caption={copy[lang].focus}
        layout={layout}
        from={captionAt(5)}
        until={FOCO_FRAMES + 6}
        color="celeste"
        onDark
      />
    </CaptionSlot>
  </AbsoluteFill>
);
