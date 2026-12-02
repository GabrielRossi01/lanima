/**
 * Touch targets under 44×44 px (section 2: "Alvos de no mínimo 44×44 px"), measured the way a finger
 * meets them: every point of a 44 px square centered on the control must land on it (or on what it
 * contains), never on a neighbor. Invisible hit areas (::before / ::after) count, as they do for a
 * tap. Runs in the page (page.evaluate). Exempt: what carries data-target-exempt (its reason as the
 * value), links inside a sentence (WCAG 2.5.8 "inline"),
 * the skip link (keyboard only) and visually hidden inputs behind a visible control.
 */
// `void`: page.evaluate(smallTargets) passes no argument.
export function smallTargets(scope: string | void): string[] {
  const SIZE = 44;
  const selector =
    "button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=switch], [role=checkbox], summary";
  const out: string[] = [];
  const inSentence = (el: HTMLElement) => {
    const parent = el.parentElement;
    if (!parent || el.tagName !== "A") return false;
    const own = (el.textContent ?? "").trim().length;
    return (parent.textContent ?? "").trim().length > own + 3;
  };
  const owner = (hit: Element | null, el: HTMLElement) => {
    if (!hit) return false;
    if (el.contains(hit)) return true;
    // An input inside its label: the label is the target.
    const label = el.closest("label");
    return Boolean(label && label.contains(hit));
  };
  // `scope`: only the controls inside it (an open sheet: what is behind it can't be touched).
  const root = (scope && document.querySelector(scope)) || document;
  for (const el of root.querySelectorAll<HTMLElement>(selector)) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.opacity === "0" || style.pointerEvents === "none") continue;
    if (el.closest("[aria-hidden=true], [inert]")) continue;
    if (el.matches('a[href^="#"]') && (el.textContent ?? "").includes("Pular")) continue;
    if (inSentence(el)) continue;
    // A deliberate exception, with its reason in the markup (data-target-exempt="…").
    if (el.closest("[data-target-exempt]")) continue;
    if (rect.width >= SIZE && rect.height >= SIZE) continue;
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const half = SIZE / 2 - 1;
    const points = [
      [cx, cy],
      [cx - half, cy],
      [cx + half, cy],
      [cx, cy - half],
      [cx, cy + half],
      [cx - half, cy - half],
      [cx + half, cy - half],
      [cx - half, cy + half],
      [cx + half, cy + half],
    ];
    const miss = points.filter(
      ([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && !owner(document.elementFromPoint(x, y), el),
    );
    if (miss.length === 0) continue;
    const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || el.tagName)
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);
    const [mx, my] = miss[0];
    const hit = document.elementFromPoint(mx, my);
    const by = hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(" ").slice(0, 3).join(".")}` : "nada";
    out.push(
      `${Math.round(r.width)}×${Math.round(r.height)} ${el.tagName.toLowerCase()} "${name}" (em ${Math.round(mx - cx)},${Math.round(my - cy)}: ${by})`,
    );
  }
  return [...new Set(out)];
}
