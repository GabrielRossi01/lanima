import type { Page } from "@playwright/test";

/**
 * Waits for the page's CSS transitions and animations to end (a sheet slides and fades in): axe
 * measures colors as painted, and mid-fade text is lighter than it will be.
 */
export async function settled(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity),
  );
}
