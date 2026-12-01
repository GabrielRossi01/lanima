import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test } from "@playwright/test";
import lighthouse from "lighthouse";
import { createAccount, signIn } from "./helpers/accounts";

// Lighthouse on the main screens, signed in, as a tablet (section 8: Performance ≥ 85 on the
// tablet). Slow, so only on request: LIGHTHOUSE=1 npx playwright test lighthouse --project=galaxy-tab-landscape
// Each page loads cold (browser cache cleared, no service worker) on a tablet's screen. "Tablet"
// (the default) is a recent tablet on Wi-Fi: Lighthouse's desktop network and CPU, and the ≥ 85 is
// checked. LH_PRESET=mobile is Lighthouse's mid-range phone on slow 4G, for the record only (README
// "Desempenho"). Results go to the console, the annotations and a JSON per page.
const MOBILE = process.env.LH_PRESET === "mobile";
const MIN_SCORE = 85;

const PORT = 9333;
const PAGES = ["/inicio", "/materias", "/estudo", "/caderno", "/atlas", "/foco"];

test.skip(!process.env.LIGHTHOUSE, "Só com LIGHTHOUSE=1 (demora alguns minutos).");

test("Lighthouse nas telas principais (tablet)", async ({ browserName }, info) => {
  test.skip(browserName !== "chromium", "Lighthouse roda no Chromium.");
  test.setTimeout(15 * 60_000);
  const base = info.project.use.baseURL!;
  const account = await createAccount();
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "lanima-lh-")), {
    baseURL: base,
    serviceWorkers: "block",
    args: [`--remote-debugging-port=${PORT}`],
  });
  try {
    const page = await context.newPage();
    await signIn(page, account);
    const cdp = await context.newCDPSession(page);
    const rows: string[] = [];
    for (const path of PAGES) {
      await cdp.send("Network.clearBrowserCache");
      const result = await lighthouse(`${base}${path}`, {
        port: PORT,
        output: "json",
        logLevel: "error",
        onlyCategories: ["performance", "accessibility", "best-practices"],
        // Keep the session (cookies, saved lists); the browser cache was cleared above.
        disableStorageReset: true,
        formFactor: "mobile",
        screenEmulation: { mobile: true, width: 800, height: 1280, deviceScaleFactor: 2, disabled: false },
        // A recent tablet on Wi-Fi: Lighthouse's desktop network and CPU (the mobile preset otherwise).
        ...(!MOBILE && {
          throttling: {
            rttMs: 40,
            throughputKbps: 10_240,
            cpuSlowdownMultiplier: 1,
            requestLatencyMs: 0,
            downloadThroughputKbps: 0,
            uploadThroughputKbps: 0,
          },
        }),
      });
      const lhr = result!.lhr;
      writeFileSync(info.outputPath(`lighthouse${path.replace(/\//g, "-")}.json`), JSON.stringify(lhr));
      const score = (id: string) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
      const ms = (id: string) => Math.round(lhr.audits[id]?.numericValue ?? 0);
      const row = `${path}: desempenho ${score("performance")} · acessibilidade ${score("accessibility")} · boas práticas ${score("best-practices")} · FCP ${ms("first-contentful-paint")} ms · LCP ${ms("largest-contentful-paint")} ms · TBT ${ms("total-blocking-time")} ms · CLS ${lhr.audits["cumulative-layout-shift"]?.numericValue?.toFixed(3)}`;
      rows.push(row);
      console.log(`[lighthouse] ${row}`);
      info.annotations.push({ type: "lighthouse", description: row });
      expect(lhr.finalDisplayedUrl).toContain(path);
      if (!MOBILE) expect.soft(score("performance"), `desempenho de ${path}`).toBeGreaterThanOrEqual(MIN_SCORE);
    }
  } finally {
    await context.close();
  }
});
