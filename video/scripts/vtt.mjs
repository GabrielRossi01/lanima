// node scripts/vtt.mjs: writes the caption files (section 4.1), one per language, for the commercial
// and the teaser, into out/. The times come from src/timeline.ts, the same numbers the scenes draw
// their texts at; nothing here is timed by hand. (Node runs the .ts files by stripping their types.)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FPS } from "../src/beats.ts";
import { copy } from "../src/copy.ts";
import { commercialCues, teaserCues } from "../src/timeline.ts";

const out = join(import.meta.dirname, "..", "out");
mkdirSync(out, { recursive: true });

/** Frame → "00:00:03.133". */
function time(frame) {
  const ms = Math.round((frame / FPS) * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor(ms / 60_000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms % 1000, 3)}`;
}

function vtt(cues, lang) {
  const body = cues
    .toSorted((a, b) => a.start - b.start)
    .map(
      (cue, i) =>
        `${i + 1}\n${time(cue.start)} --> ${time(cue.end)}\n${cue.text(copy[lang])}`,
    )
    .join("\n\n");
  return `WEBVTT\n\n${body}\n`;
}

const files = {
  "lanima-comercial-pt.vtt": vtt(commercialCues(), "pt"),
  "lanima-commercial-en.vtt": vtt(commercialCues(), "en"),
  "lanima-teaser-pt.vtt": vtt(teaserCues(), "pt"),
  "lanima-teaser-en.vtt": vtt(teaserCues(), "en"),
};
for (const [name, text] of Object.entries(files)) {
  writeFileSync(join(out, name), text);
  console.log("ok", join("out", name));
}
