import type { Page } from "@playwright/test";

/**
 * Waits for the page's transitions to end (a sheet slides and fades in): axe measures colors as
 * painted, and mid-fade text is nearly white on white. Open dialogs must also be fully opaque and
 * in place: WebKit doesn't list an @starting-style entry transition among the page's animations.
 */
export async function settled(page: Page) {
  await page.waitForFunction(() => {
    const running = document
      .getAnimations()
      .some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity);
    const moving = [...document.querySelectorAll("dialog[open]")].some((dialog) => {
      const style = getComputedStyle(dialog);
      const still = style.transform === "none" || style.transform === "matrix(1, 0, 0, 1, 0, 0)";
      return style.opacity !== "1" || !still;
    });
    return !running && !moving;
  });
}
