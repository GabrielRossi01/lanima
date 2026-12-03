import { staticFile } from "remotion";

/**
 * The soundtrack and its beat (section 6): "Technology Corporate" by Pumpupthemind (Pixabay
 * Content License, see public/audio/CREDITS.md). Measured at 115 BPM, in 16-beat phrases whose
 * last 4 beats drop the bass (the "break") before the next phrase lands.
 */

export {
  BPM,
  beatFrame,
  beatInScene,
  FPS,
  FRAMES_PER_BEAT,
  SCENE_BEATS,
  sceneFrames,
  sceneStart,
} from "./beats";

export const TRACK = staticFile("audio/technology-corporate.mp3");

/**
 * Where the video starts in the track, in frames (6.79 s): on a beat, at the break before the
 * track's second phrase. So beat 0 of the video is a beat of the track, the phrases land on beats
 * 4, 20, 36, 52, 68, 84 and 100, and the break before each fills the 4 beats ahead of it.
 */
export const TRACK_START = 204;

/** Sound effects (CC0, see CREDITS.md): kept well under the music. */
export const SFX = {
  whoosh: { src: staticFile("audio/sfx/whoosh.wav"), volume: 0.22 },
  tap: { src: staticFile("audio/sfx/tap.wav"), volume: 0.3 },
  pop: { src: staticFile("audio/sfx/pop.wav"), volume: 0.28 },
  tick: { src: staticFile("audio/sfx/tick.wav"), volume: 0.12 },
} as const;
