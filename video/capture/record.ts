import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  devices,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import type { Lang } from "./data";
import { translationScript } from "./translate";

/**
 * Records one capture: a fresh browser context signed in as the demo account, the app opened, then
 * the scripted interaction. Chrome's own screencast sends sharp frames at the device's pixels
 * (Playwright's recordVideo keeps CSS pixels: half the sharpness); only the interaction is
 * recorded, and ffmpeg turns the frames, each held until the next, into a 30 fps H.264 clip in
 * public/clips/<lang>/<name>.mp4.
 */

export type Device = "ipad" | "galaxy" | "iphone" | "desktop";

const SCALE = 2;

const DEVICES: Record<Device, BrowserContextOptions> = {
  ipad: { ...devices["iPad Pro 11 landscape"], deviceScaleFactor: SCALE },
  galaxy: { ...devices["Galaxy Tab S9 landscape"], deviceScaleFactor: SCALE },
  // The installed app fills the whole screen (393×852), not Safari's visible area (393×659): the
  // shot must match the phone frame's screen, or it is cropped at the sides.
  iphone: {
    ...devices["iPhone 16"],
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: SCALE,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE },
};

export const RECORDINGS = join(__dirname, "recordings");
export const CLIPS = join(__dirname, "..", "public", "clips");
const VIDEO_ROOT = join(__dirname, "..");

interface RecordOptions {
  browser: Browser;
  lang: Lang;
  /** "03-materias-ipad": the clip's file name. */
  name: string;
  device: Device;
  storageState: BrowserContextOptions["storageState"];
  baseURL: string;
  /** Where the app opens. */
  path: string;
  /** Waits until the screen is ready to be shown (its data loaded). */
  ready: (page: Page) => Promise<void>;
  /** The scripted interaction; `shot(name)` saves a sharp screenshot for zooms. */
  run: (page: Page, shot: (name: string) => Promise<void>) => Promise<void>;
}

/** The device's settings, for captures that only take screenshots. */
export function deviceSettings(device: Device): BrowserContextOptions {
  return DEVICES[device];
}

/** A context as the installed app (no "Instalar o Lanima"), in the capture's language. */
export async function appContext(
  browser: Browser,
  options: Pick<RecordOptions, "lang" | "device" | "storageState" | "baseURL">,
) {
  const context = await browser.newContext({
    ...DEVICES[options.device],
    baseURL: options.baseURL,
    storageState: options.storageState,
    colorScheme: "light",
    locale: options.lang === "en" ? "en-US" : "pt-BR",
    timezoneId: "America/Sao_Paulo",
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { get: () => true });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      const list = original(query);
      if (query.includes("display-mode: standalone"))
        Object.defineProperty(list, "matches", { get: () => true });
      return list;
    };
  });
  if (options.lang === "en")
    await context.addInitScript({ content: translationScript() });
  return context;
}

export async function record(options: RecordOptions) {
  const { browser, lang, name, device } = options;
  const viewport = DEVICES[device].viewport!;
  const frames = join(RECORDINGS, lang, name);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  mkdirSync(join(CLIPS, lang, "shots"), { recursive: true });

  const context = await appContext(browser, options);
  const page = await context.newPage();
  await page.goto(options.path);
  await options.ready(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  // Frames as Chrome paints them, with their time.
  const cdp = await context.newCDPSession(page);
  const shots: { file: string; at: number }[] = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `f${String(shots.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(frames, file), Buffer.from(data, "base64"));
    shots.push({ file, at: metadata.timestamp ?? Date.now() / 1000 });
    void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 95,
    maxWidth: viewport.width * SCALE,
    maxHeight: viewport.height * SCALE,
    everyNthFrame: 1,
  });
  await page.waitForTimeout(200);
  await options.run(page, async (shot) => {
    await page.screenshot({
      path: join(CLIPS, lang, "shots", `${name}-${shot}.png`),
    });
  });
  const stoppedAt = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await context.close();
  if (shots.length === 0) throw new Error("nenhum quadro gravado");

  // Each frame lasts until the next one; the last, until the end.
  const lines = shots.flatMap((s, i) => {
    const next = shots[i + 1]?.at ?? Math.max(stoppedAt, s.at + 1 / 30);
    return [
      `file '${s.file}'`,
      `duration ${Math.max(next - s.at, 1 / 120).toFixed(4)}`,
    ];
  });
  lines.push(`file '${shots.at(-1)!.file}'`);
  writeFileSync(join(frames, "frames.txt"), lines.join("\n"));
  const out = join(CLIPS, lang, `${name}.mp4`);
  execFileSync(
    "npx",
    [
      "remotion",
      "ffmpeg",
      "-y",
      "-v",
      "error",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      join(frames, "frames.txt"),
      // Remotion's ffmpeg has no fps filter: the output rate does it.
      "-vf",
      `"scale=${viewport.width * SCALE}:${viewport.height * SCALE},format=yuv420p"`,
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-crf",
      "15",
      "-preset",
      "slow",
      "-movflags",
      "+faststart",
      out,
    ],
    { cwd: VIDEO_ROOT, stdio: "inherit", shell: true },
  );
  writeFileSync(
    join(RECORDINGS, lang, `${name}.json`),
    JSON.stringify({
      name,
      device,
      lang,
      frames: shots.length,
      seconds: stoppedAt - shots[0].at,
      viewport,
    }),
  );
}
