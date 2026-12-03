// npm run render:all: the whole delivery matrix (section 1) into out/, with the names of the brief,
// then the captions (.vtt) and the portfolio's web files (out/web/). One bundle for everything.
//
//   npm run render:all                   everything
//   npm run render:all -- teaser poster  only the items whose name has one of these words
//
// The videos render one at a time with 2 threads: slower, but it fits a laptop's memory.
// Each render is the same every time (section 9): no randomness, fixed clips and track.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import {
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";

const root = join(import.meta.dirname, "..");
const out = join(root, "out");

const VIDEOS = [
  ["Comercial16x9-PT", "lanima-comercial-16x9-pt.mp4"],
  ["Comercial16x9-EN", "lanima-commercial-16x9-en.mp4"],
  ["Comercial9x16-PT", "lanima-comercial-9x16-pt.mp4"],
  ["Comercial9x16-EN", "lanima-commercial-9x16-en.mp4"],
  ["Teaser-PT", "lanima-teaser-pt.mp4"],
  ["Teaser-EN", "lanima-teaser-en.mp4"],
];
const POSTERS = [
  ["Poster-PT-1920x1080", "lanima-poster-pt.png"],
  ["Poster-EN-1920x1080", "lanima-poster-en.png"],
  ["Poster-PT-1280x640", "lanima-poster-pt-1280x640.png"],
  ["Poster-EN-1280x640", "lanima-poster-en-1280x640.png"],
];

const only = process.argv.slice(2).map((w) => w.toLowerCase());
const wanted = (name) =>
  only.length === 0 || only.some((w) => name.toLowerCase().includes(w));

const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts") });

for (const [id, file] of VIDEOS.filter(([, file]) => wanted(file))) {
  const composition = await selectComposition({ serveUrl, id });
  const started = Date.now();
  let shown = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    // As in remotion.config.ts (the Node API doesn't read it).
    imageFormat: "jpeg",
    concurrency: 2,
    outputLocation: join(out, file),
    overwrite: true,
    onProgress: ({ progress }) => {
      const step = Math.floor(progress * 10);
      if (step !== shown) {
        shown = step;
        console.log(`${file} ${step * 10}%`);
      }
    },
  });
  console.log(`ok ${file} (${Math.round((Date.now() - started) / 1000)} s)`);
}

for (const [id, file] of POSTERS.filter(([, file]) => wanted(file))) {
  const composition = await selectComposition({ serveUrl, id });
  await renderStill({
    composition,
    serveUrl,
    output: join(out, file),
    overwrite: true,
  });
  console.log(`ok ${file}`);
}

const node = (script) =>
  execFileSync(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      join(root, "scripts", script),
    ],
    { cwd: root, stdio: "inherit" },
  );
if (wanted("vtt")) node("vtt.mjs");
if (wanted("web")) node("web.mjs");
