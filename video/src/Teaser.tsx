import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { SCENES } from "./Commercial";
import { Cut } from "./components/Cut";
import { Soundtrack } from "./components/Soundtrack";
import type { SceneProps } from "./components/Stage";
import { Encerramento } from "./scenes/10-Encerramento";
import {
  TEASER_CTA_AT,
  TEASER_FRAMES,
  TEASER_FROM_BEAT,
  TEASER_PARTS,
  teaserPart,
} from "./timeline";
import { beatFrame } from "./beats";

/**
 * The teaser (section 1: 10 s, for the README and short posts): summaries, focus mode and the 3D
 * atlas, then the end card, on the track's turn. The same scenes as the commercial, cut shorter.
 */
export const Teaser: React.FC<SceneProps> = (props) => (
  <AbsoluteFill style={{ background: "#141B21" }}>
    {TEASER_PARTS.map((part, p) => {
      const { from, frames, skipFrames } = teaserPart(p);
      const scene = SCENES[part.scene];
      const Scene = scene.component;
      const last = p === TEASER_PARTS.length - 1;
      return (
        <Sequence
          key={scene.name}
          name={scene.name}
          from={from}
          durationInFrames={frames}
          premountFor={30}
        >
          {last ? (
            <Encerramento {...props} ctaAt={TEASER_CTA_AT} frames={frames} />
          ) : (
            <Sequence from={-skipFrames} layout="none">
              <Scene {...props} />
            </Sequence>
          )}
        </Sequence>
      );
    })}
    {TEASER_PARTS.slice(1).map((part, p) => (
      <Cut
        key={part.scene}
        at={teaserPart(p + 1).from}
        name={SCENES[part.scene].name}
      />
    ))}
    <Soundtrack frames={TEASER_FRAMES} offset={beatFrame(TEASER_FROM_BEAT)} />
  </AbsoluteFill>
);
