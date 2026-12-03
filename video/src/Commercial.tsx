import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { Cut } from "./components/Cut";
import { Soundtrack } from "./components/Soundtrack";
import type { SceneProps } from "./components/Stage";
import { Abertura, ABERTURA_FRAMES } from "./scenes/01-Abertura";
import { Cores, CORES_FRAMES } from "./scenes/02-Cores";
import { Materias, MATERIAS_FRAMES } from "./scenes/03-Materias";
import { Estudo, ESTUDO_FRAMES } from "./scenes/04-Estudo";
import { Caderno, CADERNO_FRAMES } from "./scenes/05-Caderno";
import { Foco, FOCO_FRAMES } from "./scenes/06-Foco";
import { Atlas, ATLAS_FRAMES } from "./scenes/07-Atlas";
import { Ranking, RANKING_FRAMES } from "./scenes/08-Ranking";
import { EmTodoLugar, TODO_LUGAR_FRAMES } from "./scenes/09-EmTodoLugar";
import { Encerramento, ENCERRAMENTO_FRAMES } from "./scenes/10-Encerramento";

/**
 * The commercial (section 4): ten scenes one after the other, the same cuts in both languages and
 * both formats; only the text and the captured screens change.
 */

export const SCENES = [
  {
    name: "01 Abertura",
    component: Abertura,
    frames: ABERTURA_FRAMES,
    wipe: false,
  },
  { name: "02 Cores", component: Cores, frames: CORES_FRAMES, wipe: false },
  {
    name: "03 Início e matérias",
    component: Materias,
    frames: MATERIAS_FRAMES,
    wipe: true,
  },
  {
    name: "04 Resumos e testes",
    component: Estudo,
    frames: ESTUDO_FRAMES,
    wipe: true,
  },
  {
    name: "05 Caderno",
    component: Caderno,
    frames: CADERNO_FRAMES,
    wipe: true,
  },
  { name: "06 Modo foco", component: Foco, frames: FOCO_FRAMES, wipe: true },
  { name: "07 Atlas 3D", component: Atlas, frames: ATLAS_FRAMES, wipe: true },
  {
    name: "08 Grupo e ranking",
    component: Ranking,
    frames: RANKING_FRAMES,
    wipe: true,
  },
  {
    name: "09 Em todo lugar",
    component: EmTodoLugar,
    frames: TODO_LUGAR_FRAMES,
    wipe: true,
  },
  {
    name: "10 Encerramento",
    component: Encerramento,
    frames: ENCERRAMENTO_FRAMES,
    wipe: true,
  },
] as const;

/** Where each scene starts. */
export const SCENE_STARTS = SCENES.reduce<number[]>(
  (starts, s, i) => [
    ...starts,
    i === 0 ? 0 : starts[i - 1] + SCENES[i - 1].frames,
  ],
  [],
);

export const COMMERCIAL_FRAMES = SCENES.reduce((sum, s) => sum + s.frames, 0);

export const Commercial: React.FC<SceneProps> = (props) => (
  <AbsoluteFill style={{ background: "#141B21" }}>
    {SCENES.map((s, i) => {
      const Scene = s.component;
      return (
        <Sequence
          key={s.name}
          name={s.name}
          from={SCENE_STARTS[i]}
          durationInFrames={s.frames}
          premountFor={30}
        >
          <Scene {...props} />
        </Sequence>
      );
    })}
    {SCENES.map((s, i) =>
      s.wipe ? <Cut key={s.name} at={SCENE_STARTS[i]} name={s.name} /> : null,
    )}
    <Soundtrack frames={COMMERCIAL_FRAMES} />
  </AbsoluteFill>
);
