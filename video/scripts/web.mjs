// node scripts/web.mjs: the portfolio's web files (section 7.1), from the EN renders in out/, into
// out/web/. For the 16:9 commercial and the teaser: an H.264 .mp4 at 1080p (≤ 8 Mbps) and at 720p,
// both with +faststart (playback starts before the download ends), and a VP9 .webm; the EN poster
// as a JPEG cover, the EN captions, and a silent loop of the teaser for the project card's preview.
// Uses Remotion's own ffmpeg: nothing else to install.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { FPS } from "../src/beats.ts";
import { teaserPart, TEASER_PARTS } from "../src/timeline.ts";

const root = join(import.meta.dirname, "..");
const out = join(root, "out");
const web = join(out, "web");
mkdirSync(web, { recursive: true });

function ffmpeg(args) {
  execFileSync("npx", ["remotion", "ffmpeg", "-y", "-v", "error", ...args], {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
}

const H264 = [
  "-c:v",
  "libx264",
  "-preset",
  "slow",
  "-profile:v",
  "high",
  "-pix_fmt",
  "yuv420p",
];
const AAC = ["-c:a", "aac", "-b:a", "160k"];
const FASTSTART = ["-movflags", "+faststart"];

/** The three web encodes of one EN render. */
function encode(source, name) {
  const input = ["-i", join(out, source)];
  ffmpeg([
    ...input,
    ...H264,
    // The app's screens need ~2–3 Mbps: the quality of the render (CRF 18), never above 8 Mbps
    // (the devices of scene 9 peak at ~10 Mbps in the render).
    ...["-crf", "18", "-maxrate", "8M", "-bufsize", "4M"],
    ...AAC,
    ...FASTSTART,
    join(web, `${name}-1080p.mp4`),
  ]);
  ffmpeg([
    ...input,
    // Quoted: the shell runs the command, and the filter must stay one argument.
    ...["-vf", '"scale=1280:720:flags=lanczos"'],
    ...H264,
    ...["-crf", "20", "-maxrate", "4M", "-bufsize", "4M"],
    ...AAC,
    ...FASTSTART,
    join(web, `${name}-720p.mp4`),
  ]);
  ffmpeg([
    ...input,
    ...["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-row-mt", "1"],
    ...["-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p"],
    ...["-c:a", "libopus", "-b:a", "128k"],
    join(web, `${name}-1080p.webm`),
  ]);
}

encode("lanima-commercial-16x9-en.mp4", "lanima-commercial-en");
encode("lanima-teaser-en.mp4", "lanima-teaser-en");

// The card's preview: the teaser's three scenes, up to the frame before the wipe into the end
// card (6 s), silent, at 720p, in both containers.
const loopFrames = teaserPart(TEASER_PARTS.length - 1).from - 8;
const loop = [
  "-i",
  join(out, "lanima-teaser-en.mp4"),
  "-t",
  (loopFrames / FPS).toFixed(4),
  "-an",
];
ffmpeg([
  ...loop,
  ...["-vf", '"scale=1280:720:flags=lanczos"'],
  ...H264,
  ...["-crf", "20", "-maxrate", "4M", "-bufsize", "4M"],
  ...FASTSTART,
  join(web, "lanima-preview-loop-720p.mp4"),
]);
ffmpeg([
  ...loop,
  ...["-vf", '"scale=1280:720:flags=lanczos"'],
  ...["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1"],
  ...["-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p"],
  join(web, "lanima-preview-loop-720p.webm"),
]);

// The cover: the 1920×1080 EN poster as a JPEG (the PNG is ~2 MB).
ffmpeg([
  "-i",
  join(out, "lanima-poster-en.png"),
  "-q:v",
  "3",
  join(web, "lanima-poster-en.jpg"),
]);

for (const vtt of ["lanima-commercial-en.vtt", "lanima-teaser-en.vtt"])
  copyFileSync(join(out, vtt), join(web, vtt));

const kb = (f) => Math.round(statSync(join(web, f)).size / 1024);
for (const f of [
  "lanima-commercial-en-1080p.mp4",
  "lanima-commercial-en-720p.mp4",
  "lanima-commercial-en-1080p.webm",
  "lanima-teaser-en-1080p.mp4",
  "lanima-teaser-en-720p.mp4",
  "lanima-teaser-en-1080p.webm",
  "lanima-preview-loop-720p.mp4",
  "lanima-preview-loop-720p.webm",
  "lanima-poster-en.jpg",
  "lanima-commercial-en.vtt",
  "lanima-teaser-en.vtt",
])
  console.log(`${f}\t${kb(f)} KB`);
