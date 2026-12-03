import React from "react";
import { Composition, Folder, Still } from "remotion";
import { FPS } from "./audio";
import { Commercial, COMMERCIAL_FRAMES } from "./Commercial";
import type { Lang } from "./copy";
import { Poster } from "./Poster";
import { Abertura, ABERTURA_FRAMES } from "./scenes/01-Abertura";
import { Teaser } from "./Teaser";
import { TEASER_FRAMES } from "./timeline";

const LANGS: readonly Lang[] = ["pt", "en"];
/** The thumbnail and GitHub's preview card. */
const POSTER_SIZES = [
  [1920, 1080],
  [1280, 640],
] as const;

/**
 * The compositions (section 1). Each in both languages (`lang`), from the same scenes; the 9:16
 * gets `layout: "portrait"`. The teaser cuts the same scenes shorter; the posters are stills.
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Folder name="Comercial">
      <Composition
        id="Comercial16x9-PT"
        component={Commercial}
        durationInFrames={COMMERCIAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{ lang: "pt" as const, layout: "landscape" as const }}
      />
      <Composition
        id="Comercial16x9-EN"
        component={Commercial}
        durationInFrames={COMMERCIAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{ lang: "en" as const, layout: "landscape" as const }}
      />
      <Composition
        id="Comercial9x16-PT"
        component={Commercial}
        durationInFrames={COMMERCIAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ lang: "pt" as const, layout: "portrait" as const }}
      />
      <Composition
        id="Comercial9x16-EN"
        component={Commercial}
        durationInFrames={COMMERCIAL_FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ lang: "en" as const, layout: "portrait" as const }}
      />
    </Folder>
    <Folder name="Teaser">
      {LANGS.map((lang) => (
        <Composition
          key={lang}
          id={`Teaser-${lang.toUpperCase()}`}
          component={Teaser}
          durationInFrames={TEASER_FRAMES}
          fps={FPS}
          width={1920}
          height={1080}
          defaultProps={{ lang, layout: "landscape" as const }}
        />
      ))}
    </Folder>
    <Folder name="Poster">
      {LANGS.flatMap((lang) =>
        POSTER_SIZES.map(([width, height]) => (
          <Still
            key={`${lang}-${width}`}
            id={`Poster-${lang.toUpperCase()}-${width}x${height}`}
            component={Poster}
            width={width}
            height={height}
            defaultProps={{ lang, layout: "landscape" as const }}
          />
        )),
      )}
    </Folder>
    <Folder name="Cenas">
      <Composition
        id="Cena01-Abertura-16x9"
        component={Abertura}
        durationInFrames={ABERTURA_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={{ lang: "pt" as const, layout: "landscape" as const }}
      />
    </Folder>
  </>
);
