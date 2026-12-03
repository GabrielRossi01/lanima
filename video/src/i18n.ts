import type { Lang } from "./copy";

const LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-US" };

/** "1.240 pts" in Portuguese, "1,240 pts" in English. */
export function formatPoints(lang: Lang, points: number): string {
  return `${new Intl.NumberFormat(LOCALE[lang]).format(points)} pts`;
}

/** "1h 45m" in both languages (the app's short form). */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** "24:59": the focus timer. */
export function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
