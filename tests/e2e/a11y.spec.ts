import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import {
  createAccount,
  seedAssessment,
  seedGoal,
  seedSubject,
  seedTopics,
  signIn,
  type TestAccount,
} from "./helpers/accounts";
import { seedProject, seedTasks } from "./helpers/extension";
import { expect, test } from "./helpers/fixtures";
import { seedGroup } from "./helpers/groups";
import { seedNotebook } from "./helpers/notebook";
import { seedFinishedAttempt, seedSummary, seedTest } from "./helpers/study";
import { smallTargets } from "./helpers/targets";

// Section 8 (WCAG 2.2 AA): axe on every main screen, with content, in both themes. A serious or
// critical problem fails the test; the rest is listed in the annotations.

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

async function seedEverything(account: TestAccount) {
  const subject = await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
  await seedTopics(account, subject.id, ["Sistema esquelético", "Articulações"]);
  await seedAssessment(account, { subject_id: subject.id, title: "P1", kind: "prova", date: addDays(3) });
  await seedGoal(account, { title: "Revisar ossos do crânio", date: addDays(0), subject_id: subject.id });
  const { summaryId } = await seedSummary(account, { fileName: "Slides Esqueleto", subjectId: subject.id });
  const { testId, questionIds } = await seedTest(account, { subjectId: subject.id, title: "Ossos · revisão" });
  const { attemptId } = await seedFinishedAttempt(account, {
    testId,
    questionIds,
    responses: questionIds.map(() => null),
  });
  const { pageIds } = await seedNotebook(account, { title: "Aula 07", subjectId: subject.id });
  const project = await seedProject(account, { name: "Hipertensão na comunidade", advisor: "Profa. Lima" });
  await seedTasks(account, project.id, [{ title: "Agendar visita à UBS", position: 1 }]);
  await seedGroup("Biomedicina 3º semestre", [account]);
  return { subject, summaryId, testId, attemptId, pageId: pageIds[0] };
}

async function scan(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
  // Lists and cards come from the device's copy or the server: let them settle.
  await page.waitForLoadState("networkidle").catch(() => {});
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return result.violations.map((v) => ({
    path,
    id: v.id,
    impact: v.impact ?? "minor",
    help: v.help,
    targets: v.nodes.slice(0, 4).map((n) => n.target.join(" ")),
    count: v.nodes.length,
  }));
}

for (const scheme of ["light", "dark"] as const) {
  test(`axe nas telas principais, tema ${scheme === "light" ? "claro" : "escuro"}`, async ({ page, account }, info) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ colorScheme: scheme });
    const s = await seedEverything(account);
    const paths = [
      "/inicio",
      "/materias",
      `/materias/${s.subject.id}`,
      "/estudo",
      `/estudo/resumo/${s.summaryId}`,
      `/estudo/novo-teste?materia=${s.subject.id}`,
      `/estudo/fazer?teste=${s.testId}`,
      `/estudo/resultado?tentativa=${s.attemptId}`,
      "/caderno",
      `/caderno/editar?pagina=${s.pageId}`,
      "/atlas",
      "/foco",
      "/extensao",
      "/arquivos",
      "/grupo",
      "/perfil",
      "/sobre",
    ];
    const all = [];
    const small: string[] = [];
    for (const path of paths) {
      all.push(...(await scan(page, path)));
      // Touch targets (section 2): the layout is the same in both themes, measured once.
      if (scheme === "light") small.push(...(await page.evaluate(smallTargets)).map((t) => `${path}: ${t}`));
    }
    expect(small, "alvos de toque menores que 44×44 px").toEqual([]);
    for (const v of all) {
      info.annotations.push({
        type: `axe ${v.impact}`,
        description: `${v.path} · ${v.id} (${v.count}): ${v.help} → ${v.targets.join(" | ")}`,
      });
    }
    console.log(
      all
        .map((v) => `[axe ${scheme}] ${v.impact} ${v.path} ${v.id} ×${v.count}: ${v.help} → ${v.targets.join(" | ")}`)
        .join("\n"),
    );
    expect(
      all.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.path} ${v.id}`),
    ).toEqual([]);
  });
}

test.describe("sem sessão", () => {
  for (const scheme of ["light", "dark"] as const) {
    test(`axe nas telas de entrada, tema ${scheme === "light" ? "claro" : "escuro"}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      try {
        const all = [];
        for (const path of ["/entrar", "/criar-conta", "/entrar/TST-ZZZ", "/~offline"]) {
          all.push(...(await scan(page, path)));
        }
        // Onboarding: a new account, signed in, not onboarded yet.
        const fresh = await createAccount({ onboarded: false });
        await signIn(page, fresh, "/boas-vindas");
        all.push(...(await scan(page, "/boas-vindas")));
        console.log(all.map((v) => `[axe ${scheme}] ${v.impact} ${v.path} ${v.id}: ${v.help}`).join("\n"));
        expect(
          all.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.path} ${v.id}`),
        ).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
});

test("teclado: pular para o conteúdo, o menu em ordem e o foco sempre visível", async ({ page, account }) => {
  expect(account.id).toBeTruthy();
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  // Each focused control shows a ring (outline or box-shadow), never nothing.
  // On the control, or on the field's frame around it (a search pill rings with focus-within).
  const ring = () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "nada";
      const shows = (node: Element) => {
        const s = getComputedStyle(node);
        return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
      };
      let node: Element | null = el;
      for (let up = 0; node && up < 3; up++, node = node.parentElement) if (shows(node)) return "ok";
      return `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`;
    });
  expect(await ring()).toBe("ok");
  const nav = page.getByRole("navigation", { name: "Principal" });
  const names: string[] = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const inNav = await nav.evaluate((n) => n.contains(document.activeElement));
    // The tablet's portrait rail shows only icons: their names are in aria-label.
    if (inNav) {
      names.push(
        await page.evaluate(() => {
          const el = document.activeElement;
          return (el?.getAttribute("aria-label") || el?.textContent || "").trim();
        }),
      );
    }
    const shown = await ring();
    // Past the last control the focus leaves the page (a short screen on a phone): done.
    if (shown === "nada") break;
    expect(shown, `foco visível no Tab ${i + 1}`).toBe("ok");
  }
  // The menu's screens, in the menu's order (the tablet's side menu or the phone's bottom bar).
  const order = ["Início", "Matérias", "Caderno", "Resumos e testes", "Atlas 3D", "Modo foco", "Foco", "Ranking"];
  const seen = names.filter((n) => order.includes(n));
  expect(seen.length).toBeGreaterThanOrEqual(4);
  expect(seen).toEqual([...seen].sort((a, b) => order.indexOf(a) - order.indexOf(b)));

  // Enter on the skip link puts the focus in the content.
  await page.goto("/inicio");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#conteudo")).toBeFocused();
});
