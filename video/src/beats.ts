/**
 * The video's beat grid (section 6), without Remotion: the scenes, the teaser and the caption files
 * (scripts/vtt.mjs, run by Node) all read their timing from here. The track is measured at 115 BPM,
 * in 16-beat phrases whose last 4 beats drop the bass (the "break") before the next phrase lands.
 */

export const FPS = 30;

/** Beats per minute of the track. */
export const BPM = 115;

/** Frames between two beats: 30 * 60 / BPM (15.65). */
export const FRAMES_PER_BEAT = (FPS * 60) / BPM;

/** The frame of beat `n` (0 = the start of the video), rounded to a whole frame. */
export function beatFrame(n: number): number {
  return Math.round(n * FRAMES_PER_BEAT);
}

/**
 * The beat each scene starts on, and (last) the beat the video ends on. Focus mode starts on the
 * phrase at beat 52 (27.1 s): the "turn" the brief asks for around 28 s. Atlas starts on the next
 * phrase (68), and the closing card on the break (96), so the bass drops out under the logo.
 */
export const SCENE_BEATS = [0, 6, 13, 24, 41, 52, 68, 77, 88, 96, 106] as const;

/** Where scene `i` (0-based) starts, in frames of the commercial. */
export function sceneStart(i: number): number {
  return beatFrame(SCENE_BEATS[i]);
}

/** How many frames scene `i` (0-based) lasts. */
export function sceneFrames(i: number): number {
  return beatFrame(SCENE_BEATS[i + 1]) - beatFrame(SCENE_BEATS[i]);
}

/** Frames from the start of scene `i` to beat `n` of the video. */
export function beatInScene(i: number, n: number): number {
  return beatFrame(n) - beatFrame(SCENE_BEATS[i]);
}
