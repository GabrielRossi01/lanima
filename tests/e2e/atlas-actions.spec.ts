import type { Page } from "@playwright/test";
import { adminClient, liftAppAiCap, seedSubject, type TestAccount } from "./helpers/accounts";
import { expect, test } from "./helpers/fixtures";
import { notebooksOf } from "./helpers/notebook";
import { acceptAiNotice } from "./helpers/study";

// The Atlas 3D with the rest of the app (section 7.6): "Gerar questões sobre isto" with the simulated
// AI provider (playwright.config.ts), "Salvar no caderno", the subject's Atlas tab and the search.

test.beforeAll(liftAppAiCap);

const panel = (page: Page) => page.getByRole("complementary", { name: "Estrutura" });

async function atlasQuestionsOf(account: TestAccount) {
  const { data, error } = await adminClient()
    .from("questions")
    .select("source, document_id, subject_id, topic")
    .eq("user_id", account.id);
  if (error) throw error;
  return data;
}

test.describe("Atlas 3D com o resto do app", () => {
  test("“Gerar questões sobre isto”: os fatos como fonte, o tópico marcado e a fonte em cada questão", async ({
    page,
    account,
  }) => {
    const subject = await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
    await seedSubject(account, { name: "Bioquímica", color: "rosa" });
    await acceptAiNotice(account);

    await page.goto("/atlas?camada=ossos&estrutura=femur");
    await expect(panel(page).getByRole("heading", { name: "Fêmur" })).toBeVisible();
    // Only the subject where the femur is studied.
    await expect(panel(page).getByRole("list", { name: "Usado nas matérias" }).getByRole("link")).toHaveText([
      "Anatomia Humana",
    ]);
    await panel(page).getByRole("link", { name: "Gerar questões sobre isto" }).click();

    // Step 1: the structure comes checked, its subject chosen, only its name as topic.
    await expect(page.getByRole("heading", { level: 1, name: "Escolha o conteúdo" })).toBeVisible();
    await expect(page.getByLabel("Matéria do teste")).toHaveValue(subject.id);
    await expect(page.getByRole("checkbox", { name: "Fêmur, Ossos" })).toBeChecked();
    await expect(
      page.getByText("Cada questão mostra de onde veio: “Atlas 3D · Fêmur”.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole("group", { name: "Tópicos do Atlas 3D" }).getByRole("button")).toHaveText(["Fêmur"]);
    await expect(page.getByRole("button", { name: "Fêmur", exact: true })).toHaveAttribute("aria-pressed", "true");
    const aside = page.getByRole("complementary", { name: "Resumo do conteúdo" });
    await expect(aside).toContainText("1 fonte");
    await expect(aside).toContainText("1 estrutura do Atlas");
    await aside.getByRole("button", { name: "Continuar" }).click();

    // Step 2: a short test (three facts), from the structure.
    await expect(page.getByRole("heading", { level: 1, name: "Configure o teste" })).toBeVisible();
    const summary = page.getByRole("complementary", { name: "Seu teste" });
    await expect(summary).toContainText("5 questões");
    await expect(summary).toContainText("2 fáceis · 2 médias · 1 difícil");
    await summary.getByRole("button", { name: "Gerar questões" }).click();

    // Step 3: every question cites the Atlas.
    await expect(page.getByRole("heading", { level: 1, name: "Escolha as questões" })).toBeVisible();
    const list = page.getByRole("list", { name: "Questões sugeridas" });
    await expect(list.getByRole("listitem").first()).toContainText("Atlas 3D · Fêmur");
    const stored = await atlasQuestionsOf(account);
    expect(stored.length).toBeGreaterThanOrEqual(5);
    for (const q of stored) {
      expect(q.source).toMatchObject({ atlas: "femur" });
      expect(q.document_id).toBeNull();
      expect(q.subject_id).toBe(subject.id);
      expect(q.topic).toBe("Fêmur");
    }
    await expect(page.getByLabel("Nome do teste")).toHaveValue(/^Fêmur · /);
    await page.getByRole("button", { name: "Criar teste" }).click();
    await expect(page).toHaveURL(/\/estudo\/fazer\?teste=/);
    const { data: tests } = await adminClient().from("tests").select("config").eq("user_id", account.id);
    expect(tests?.[0]?.config).toMatchObject({ sources: { atlasIds: ["femur"] }, topics: ["Fêmur"] });
  });

  test("“Salvar no caderno”: uma página com o nome e os 3 fatos, no caderno Atlas 3D", async ({ page, account }) => {
    await page.goto("/atlas?camada=ossos&estrutura=femur");
    await panel(page).getByRole("button", { name: "Salvar no caderno" }).click();
    let sheet = page.getByRole("dialog", { name: "Salvar no caderno" });
    await expect(sheet).toContainText("Maior e mais longo osso do corpo");
    // First time: the "Atlas 3D" notebook is created when saving.
    await expect(sheet.getByRole("radio", { name: /^Atlas 3D Criado agora/ })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("button", { name: "Salvar página" }).click();
    await expect(page.getByText("Fêmur salvo no caderno")).toBeVisible();
    // She stays in the Atlas.
    await expect(sheet).toBeHidden();
    await expect(panel(page).getByRole("heading", { name: "Fêmur" })).toBeVisible();

    // The next one goes into the same notebook.
    await panel(page).getByRole("button", { name: "Fechar a estrutura" }).click();
    await panel(page).getByRole("button", { name: "Úmero" }).click();
    await panel(page).getByRole("button", { name: "Salvar no caderno" }).click();
    sheet = page.getByRole("dialog", { name: "Salvar no caderno" });
    await expect(sheet.getByRole("radio", { name: /^Atlas 3D 1 página/ })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("button", { name: "Salvar página" }).click();
    await expect(page.getByText("Úmero salvo no caderno")).toBeVisible();
    await expect
      .poll(async () => (await notebooksOf(account)).map((n) => [n.title, n.subject_id, n.notebook_pages.length]), {
        timeout: 15_000,
      })
      .toEqual([["Atlas 3D", null, 2]]);

    // The toast opens the new page: the text boxes are there to write over.
    await page.getByRole("button", { name: "Abrir a página" }).last().click();
    await expect(page.getByRole("heading", { level: 1, name: "Atlas 3D" })).toBeVisible();
    const boxes = page.getByRole("textbox", { name: "Caixa de texto" });
    await expect(boxes).toHaveCount(3);
    await expect(boxes.nth(0)).toHaveValue("Atlas 3D · Ossos");
    await expect(boxes.nth(1)).toHaveValue("Úmero");
    await expect(boxes.nth(2)).toHaveValue(/^• /);
  });

  test("a aba Atlas 3D da matéria e a busca do Início abrem a estrutura", async ({ page, account }) => {
    const anatomy = await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
    const biochemistry = await seedSubject(account, { name: "Bioquímica", color: "rosa" });

    await page.goto(`/materias/${anatomy.id}`);
    await page.getByRole("tab", { name: "Atlas 3D" }).click();
    await expect(page.getByText("Estruturas do Atlas ligadas a Anatomia Humana.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Atlas: Ossos" }).getByRole("link")).toHaveCount(15);
    await expect(page.getByRole("list", { name: "Atlas: Músculos" }).getByRole("link")).toHaveCount(13);
    await page
      .getByRole("list", { name: "Atlas: Ossos" })
      .getByRole("link", { name: /^Fêmur/ })
      .click();
    await expect(page).toHaveURL(/\/atlas\?camada=ossos&estrutura=femur/);
    await expect(panel(page).getByRole("heading", { name: "Fêmur" })).toBeVisible();

    // A subject the Atlas doesn't cover.
    await page.goto(`/materias/${biochemistry.id}`);
    await page.getByRole("tab", { name: "Atlas 3D" }).click();
    await expect(page.getByText("Nenhuma estrutura do Atlas nesta matéria")).toBeVisible();

    // The facts are searched too.
    await page.goto("/inicio");
    await page.getByRole("searchbox").first().fill("ranvier");
    const results = page.getByRole("region", { name: /resultados/i });
    await expect(results.getByRole("region", { name: "Atlas 3D" })).toBeVisible();
    await results.getByRole("link", { name: /Bainha de mielina/ }).click();
    await expect(page).toHaveURL(/camada=celulas&estrutura=bainha-de-mielina/);
    await expect(panel(page).getByRole("heading", { name: "Bainha de mielina" })).toBeVisible();
  });
});
