import { beatFrame, beatInScene, SCENE_BEATS, sceneFrames } from "./beats.ts";
import type { Copy } from "./copy.ts";

/**
 * When each text comes on screen (section 4.1): the scenes draw them at these frames, and
 * scripts/vtt.mjs writes the caption files (.vtt) from the same numbers, so the subtitles never
 * drift from the picture. No Remotion here: Node reads this file too.
 */

/** A caption comes in this many frames after its scene starts, once the wipe has cleared. */
export const CAPTION_IN = 6;

export type CaptionKey = Exclude<keyof Copy, "brand" | "tagline" | "labels">;

/** Each scene's caption and the frame (in the scene) it comes in; scene 1 has the logo instead. */
export const SCENE_CAPTIONS: readonly ({
  key: CaptionKey;
  at: number;
} | null)[] = [
  null,
  // The sentence lands on the half beat after the color bands.
  { key: "colors", at: beatInScene(1, 9.5) },
  { key: "subjects", at: CAPTION_IN },
  { key: "study", at: CAPTION_IN },
  { key: "notebook", at: CAPTION_IN },
  { key: "focus", at: CAPTION_IN },
  { key: "atlas", at: CAPTION_IN },
  { key: "group", at: CAPTION_IN },
  { key: "everywhere", at: CAPTION_IN },
  // The call to action lands on the phrase at beat 100.
  { key: "cta", at: beatInScene(9, 100) },
];

/** The frame (in scene `i`) its caption comes in. */
export function captionAt(i: number): number {
  const caption = SCENE_CAPTIONS[i];
  if (!caption) throw new Error(`a cena ${i + 1} não tem legenda`);
  return caption.at;
}

/** Scene 1: the letters of "Lanima" rise on beat 4, as the phrase lands. */
export const BRAND_AT = beatFrame(4);

/** The end card: the line under the logo comes in this many frames after the card starts. */
export const TAGLINE_AT = 18;

/**
 * The teaser (10 s): three scenes and the end card, from the commercial's turn (beat 52), so it
 * opens on a phrase of the track. Each cut is on a beat; `skip` is how many beats of the scene are
 * left out at its start, so its own beats still fall on the track's.
 */
export const TEASER_FRAMES = 300;
export const TEASER_FROM_BEAT = 52;

/** The frame of the teaser's beat `n`. */
export function teaserBeat(n: number): number {
  return beatFrame(TEASER_FROM_BEAT + n) - beatFrame(TEASER_FROM_BEAT);
}

export interface TeaserPart {
  /** The commercial's scene (0-based). */
  scene: number;
  /** The teaser beat it starts on. */
  beat: number;
  /** Beats of the scene left out at its start. */
  skip: number;
}

export const TEASER_PARTS: readonly TeaserPart[] = [
  // The PDF is read, then the summary arrives on the part's beat 2.
  { scene: 3, beat: 0, skip: 4 },
  // Rain, then Lo-fi on the part's beat 2: two beats each.
  { scene: 5, beat: 4, skip: 3 },
  { scene: 6, beat: 8, skip: 2 },
  // The end card: logo, line and call to action, while the track fades out.
  { scene: 9, beat: 12, skip: 0 },
];

/** Where teaser part `p` starts, and how many frames it lasts. */
export function teaserPart(p: number): {
  from: number;
  frames: number;
  skipFrames: number;
} {
  const part = TEASER_PARTS[p];
  const from = teaserBeat(part.beat);
  const next = TEASER_PARTS[p + 1];
  return {
    from,
    frames: (next ? teaserBeat(next.beat) : TEASER_FRAMES) - from,
    skipFrames: beatInScene(part.scene, SCENE_BEATS[part.scene] + part.skip),
  };
}

/** The teaser's end card: the call to action comes in on its beat 1. */
export const TEASER_CTA_AT = beatFrame(1);

/** One on-screen text and when it shows, in frames of the whole video. */
export interface Cue {
  start: number;
  end: number;
  /** The text, from copy.ts. */
  text: (copy: Copy) => string;
}

/** The commercial's on-screen texts: each stays until its scene ends. */
export function commercialCues(): Cue[] {
  const start = (i: number) => beatFrame(SCENE_BEATS[i]);
  const cues: Cue[] = [
    { start: BRAND_AT, end: start(1), text: (c) => c.brand },
  ];
  SCENE_CAPTIONS.forEach((caption, i) => {
    if (caption)
      cues.push({
        start: start(i) + caption.at,
        end: start(i) + sceneFrames(i),
        text: (c) => c[caption.key].text,
      });
  });
  const last = SCENE_CAPTIONS.length - 1;
  cues.splice(cues.length - 1, 0, {
    start: start(last) + TAGLINE_AT,
    end: start(last) + sceneFrames(last),
    text: (c) => c.tagline,
  });
  return cues;
}

/** The teaser's on-screen texts: a caption already in when its part starts shows from the cut. */
export function teaserCues(): Cue[] {
  return TEASER_PARTS.flatMap((part, p) => {
    const { from, frames, skipFrames } = teaserPart(p);
    const caption = SCENE_CAPTIONS[part.scene]!;
    const end = from + frames;
    if (p === TEASER_PARTS.length - 1)
      return [
        { start: from + TAGLINE_AT, end, text: (c: Copy) => c.tagline },
        { start: from + TEASER_CTA_AT, end, text: (c: Copy) => c.cta.text },
      ];
    return [
      {
        start: from + Math.max(0, caption.at - skipFrames),
        end,
        text: (c: Copy) => c[caption.key].text,
      },
    ];
  });
}
