// node scripts/clip-meta.mjs: writes src/clips.json with the length (s) of each captured clip, per
// language. The scenes speed each clip up or down to fit the same cut in PT and EN.
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = {};
for (const lang of ["pt", "en"]) {
  out[lang] = {};
  for (const file of readdirSync(join(root, "public", "clips", lang)).filter(
    (f) => f.endsWith(".mp4"),
  )) {
    const seconds = execFileSync(
      "npx",
      [
        "remotion",
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        join("public", "clips", lang, file),
      ],
      { cwd: root, shell: true },
    )
      .toString()
      .trim();
    out[lang][file.replace(/\.mp4$/, "")] = Number(seconds);
  }
}
writeFileSync(
  join(root, "src", "clips.json"),
  `${JSON.stringify(out, null, 2)}\n`,
);
console.log(Object.keys(out.pt).length, "clipes por idioma");
