import { defineConfig } from "@playwright/test";
import webpush from "web-push";
import { localSupabaseEnv } from "../../tests/e2e/helpers/local-supabase";

/**
 * The captures of the commercial (section 3): the real app, production build, LOCAL Supabase,
 * simulated AI. Run from the repository root:
 *   npx playwright test -c video/capture/playwright.config.ts
 */

const PORT = 3200;
const HOST = "127.0.0.1";

const supabase = localSupabaseEnv();
process.env.E2E_SUPABASE_URL = supabase.url;
process.env.E2E_SUPABASE_PUBLISHABLE_KEY = supabase.publishableKey;
process.env.E2E_SUPABASE_SECRET_KEY = supabase.secretKey;
process.env.E2E_MAILPIT_URL = supabase.mailpitUrl;
const keys = webpush.generateVAPIDKeys();

export default defineConfig({
  testDir: ".",
  testMatch: "*.capture.ts",
  // One capture at a time: a busy machine records stutters.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  reporter: "list",
  outputDir: "../../test-results/capture",
  use: { baseURL: `http://${HOST}:${PORT}`, browserName: "chromium" },
  projects: [
    { name: "pt", metadata: { lang: "pt" } },
    { name: "en", metadata: { lang: "en" } },
  ],
  webServer: {
    command: `npm run build && npx next start -H ${HOST} -p ${PORT}`,
    cwd: "../..",
    url: `http://${HOST}:${PORT}/inicio`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
    env: {
      NEXT_PUBLIC_SUPABASE_URL: supabase.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
      NEXT_PUBLIC_AUTH_PROVIDERS: "",
      // No real AI call while capturing (section 3.2).
      AI_PRIMARY_PROVIDER: "mock",
      AI_FALLBACK_PROVIDER: "",
      SUPABASE_SECRET_KEY: supabase.secretKey,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
    },
  },
});
