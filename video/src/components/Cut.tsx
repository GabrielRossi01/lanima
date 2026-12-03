import React from "react";
import { Sequence } from "remotion";
import { DiagonalWipe } from "./DiagonalWipe";
import { Sfx } from "./Sfx";

/** A cut between scenes at frame `at`: the diagonal wipe across it (16 frames) and its whoosh. */
export const Cut: React.FC<{ at: number; name: string }> = ({ at, name }) => (
  <>
    <Sequence name={`Wipe ${name}`} from={at - 8} durationInFrames={16}>
      <DiagonalWipe />
    </Sequence>
    <Sfx kind="whoosh" at={at - 5} />
  </>
);
