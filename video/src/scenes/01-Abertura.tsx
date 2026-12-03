import React from "react";
import { AbsoluteFill } from "remotion";
import { beatFrame, sceneFrames } from "../audio";
import { DarkBackdrop } from "../components/DarkBackdrop";
import { LanimaLogo, type LogoTiming } from "../components/LanimaLogo";
import { Sfx } from "../components/Sfx";
import type { SceneProps } from "../components/Stage";
import { BRAND_AT } from "../timeline";

/** Scene 1 lasts 6 beats (3.1 s): the track's break, then the phrase lands on beat 4. */
export const ABERTURA_FRAMES = sceneFrames(0);

/**
 * The square springs in, the strands draw one after the other over the break, the three rungs
 * land on beats 2, 2½ and 3, one by one, and the letters of "Lanima" rise on beat 4, as the
 * phrase lands (Marca-Animacao.html).
 */
const TIMING: LogoTiming = {
  tile: 0,
  strands: [6, 12],
  rungs: [beatFrame(2), beatFrame(2.5), beatFrame(3)],
  letters: BRAND_AT,
};

export const Abertura: React.FC<SceneProps> = ({ layout }) => (
  <DarkBackdrop>
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <LanimaLogo
        size={layout === "portrait" ? 150 : 180}
        onDark
        timing={TIMING}
      />
    </AbsoluteFill>
    {TIMING.rungs.map((at) => (
      <Sfx key={at} kind="pop" at={at} />
    ))}
  </DarkBackdrop>
);
