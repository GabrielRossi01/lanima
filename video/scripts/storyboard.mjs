// node scripts/storyboard.mjs: one still of each scene (step 3), in the four versions, at half scale,
// into out/storyboard/<composition>/NN.png. One bundle, one browser, for all 40 stills.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const root = join(import.meta.dirname, "..");
/** A telling moment of each scene (frame in the commercial). */
const FRAMES = [80, 190, 360, 450, 830, 880, 1190, 1240, 1480, 1620];
const COMPOSITIONS = [
  "Comercial16x9-PT",
  "Comercial16x9-EN",
  "Comercial9x16-PT",
  "Comercial9x16-EN",
];

const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts") });
for (const id of COMPOSITIONS) {
  const composition = await selectComposition({ serveUrl, id });
  mkdirSync(join(root, "out", "storyboard", id), { recursive: true });
  for (const [i, frame] of FRAMES.entries()) {
    const output = join(
      root,
      "out",
      "storyboard",
      id,
      `${String(i + 1).padStart(2, "0")}.png`,
    );
    await renderStill({
      composition,
      serveUrl,
      frame,
      output,
      scale: 0.5,
      overwrite: true,
    });
    console.log(id, i + 1, frame);
  }
}
