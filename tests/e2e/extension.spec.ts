import type { Locator, Page } from "@playwright/test";
import { addDays, formatDate, todayIn } from "../../lib/dates/calendar";
import { shortDay } from "../../lib/extension/model";
import { expect, test } from "./helpers/fixtures";
import { projectsOf, seedEvents, seedHours, seedProject, seedTasks, serverBoard } from "./helpers/extension";
import { describeHorizontalOverflow } from "./helpers/overflow";

const today = () => todayIn(new Date());

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { overflow, report } = await page.evaluate(describeHorizontalOverflow);
  expect(overflow, `${label}: ${overflow}px de rolagem horizontal${report}`).toBeLessThanOrEqual(0);
}

const column = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^${title}`) });
const titlesIn = (region: Locator) =>
  region
    .getByRole("button", { name: /.+/ })
    .evaluateAll((els) =>
      els
        .filter((el) => el.getAttribute("aria-roledescription") === "tarefa arrastável")
        .map((el) => el.getAttribute("aria-label")?.split(",")[0]),
    );

/**
 * Drags with the mouse, in small steps (dnd-kit starts after 6 px), to the middle of the part of
 * `to` on screen: on narrow screens the next column only peeks in at the edge.
 */
async function drag(page: Page, from: Locator, to: Locator) {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 3 });
  let b = (await to.boundingBox())!;
  const width = page.viewportSize()!.width;
  const y = b.y + Math.min(b.height / 2, 120);
  if (b.x + b.width / 2 > width) {
    // Held at the edge, the board scrolls by itself (as under a finger on a phone) until the
    // column comes in; then the card is let go in its middle, away from the edge.
    await page.mouse.move(width - 6, y, { steps: 12 });
    await expect.poll(async () => (await to.boundingBox())!.x, { timeout: 5_000 }).toBeLessThan(width / 2);
    b = (await to.boundingBox())!;
  }
  const x = (Math.max(b.x, 0) + Math.min(b.x + b.width, width)) / 2;
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.move(x + 2, y + 2, { steps: 2 });
  await page.mouse.up();
}

test.describe("Projeto de extensão", () => {
  test("sem projeto: criar, editar, criar outro e trocar; a escolha fica no aparelho", async ({ page, account }) => {
    await page.goto("/extensao");
    await expect(page.getByRole("heading", { name: "Seu projeto de extensão" })).toBeVisible();
    await page.getByRole("button", { name: "Criar projeto" }).click();

    const sheet = page.getByRole("dialog", { name: "Novo projeto de extensão" });
    await sheet.getByRole("button", { name: "Criar projeto" }).click();
    await expect(sheet.getByText("Dê um nome para o projeto.")).toBeVisible();
    await sheet.getByLabel("Nome do projeto").fill("Hipertensão na comunidade");
    await sheet.getByLabel("Orientação (opcional)").fill("Profa. Lima");
    const due = addDays(today(), 17);
    await sheet.getByLabel("Entrega final (opcional)").fill(formatDate(due));
    await sheet.getByLabel("Horas exigidas").fill("");
    await sheet.getByRole("button", { name: "Criar projeto" }).click();
    await expect(sheet.getByText("Quantas horas o projeto exige?")).toBeVisible();
    await sheet.getByLabel("Horas exigidas").fill("80");
    await sheet.getByRole("button", { name: "Criar projeto" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Hipertensão na comunidade" })).toBeVisible();
    await expect(page.getByText(`Orientação: Profa. Lima · entrega final em ${shortDay(due)}`)).toBeVisible();
    await expect(page.getByText("de 80h exigidas")).toBeVisible();
    await expect
      .poll(() => projectsOf(account))
      .toMatchObject([
        { name: "Hipertensão na comunidade", advisor: "Profa. Lima", due_date: due, required_hours: 80 },
      ]);
    await expectNoHorizontalScroll(page, "/extensao");

    // Edit.
    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    await page.getByRole("button", { name: "Editar projeto" }).click();
    const edit = page.getByRole("dialog", { name: "Editar projeto" });
    await expect(edit.getByLabel("Nome do projeto")).toHaveValue("Hipertensão na comunidade");
    await edit.getByLabel("Orientação (opcional)").fill("");
    await edit.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText(`Entrega final em ${shortDay(due)}`, { exact: true })).toBeVisible();

    // Another project: it opens, and the switcher goes back.
    await page.getByRole("button", { name: "Trocar de projeto" }).click();
    await page.getByRole("dialog", { name: "Seus projetos" }).getByRole("button", { name: "Novo projeto" }).click();
    const second = page.getByRole("dialog", { name: "Novo projeto de extensão" });
    await second.getByLabel("Nome do projeto").fill("Saúde na escola");
    await second.getByRole("button", { name: "Criar projeto" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na escola" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na escola" })).toBeVisible();

    await page.getByRole("button", { name: "Trocar de projeto" }).click();
    const switcher = page.getByRole("dialog", { name: "Seus projetos" });
    await expect(switcher.getByRole("button", { name: /Saúde na escola/ })).toHaveAttribute("aria-current", "true");
    await switcher.getByRole("button", { name: /Hipertensão na comunidade/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Hipertensão na comunidade" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Hipertensão na comunidade" })).toBeVisible();
  });

  test("quadro: nova tarefa com etiqueta e data, arrastar para Fazendo, concluir pelo formulário", async ({
    page,
    account,
  }) => {
    const project = await seedProject(account);
    await seedTasks(account, project.id, [{ title: "Agendar visita à UBS", position: 1 }]);
    await page.goto("/extensao");
    await expect(page.getByRole("heading", { level: 1, name: project.name })).toBeVisible();

    await page.getByRole("button", { name: "Nova tarefa" }).click();
    const sheet = page.getByRole("dialog", { name: "Nova tarefa" });
    await sheet.getByRole("button", { name: "Adicionar" }).click();
    await expect(sheet.getByText("Escreva a tarefa.")).toBeVisible();
    await sheet.getByLabel("Tarefa").fill("Aferição de pressão na feira");
    await sheet.getByRole("button", { name: "Campo" }).click();
    await expect(sheet.getByLabel("Etiqueta (opcional)")).toHaveValue("Campo");
    await expect(sheet.getByRole("radio", { name: "Verde" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByLabel("Data (opcional)").fill(formatDate(today()));
    await sheet.getByRole("button", { name: "Adicionar" }).click();

    const todo = column(page, "A fazer");
    await expect(card(page, "Aferição de pressão na feira")).toContainText("Hoje");
    await expect.poll(() => titlesIn(todo)).toEqual(["Agendar visita à UBS", "Aferição de pressão na feira"]);
    await expect
      .poll(() => serverBoard(project.id))
      .toMatchObject([
        { title: "Agendar visita à UBS", status: "a_fazer" },
        {
          title: "Aferição de pressão na feira",
          status: "a_fazer",
          label: "Campo",
          label_color: "verde",
          due_date: today(),
        },
      ]);

    // Drag it to Fazendo (mouse; the pen works the same way).
    await drag(page, card(page, "Aferição de pressão na feira"), column(page, "Fazendo"));
    await expect.poll(() => titlesIn(column(page, "Fazendo"))).toEqual(["Aferição de pressão na feira"]);
    await expect
      .poll(async () => (await serverBoard(project.id)).find((t) => t.title.startsWith("Aferição"))?.status)
      .toBe("fazendo");

    // Open it and move it to Feito from the form: the server notes when.
    await card(page, "Aferição de pressão na feira").click();
    const opened = page.getByRole("dialog", { name: "Tarefa" });
    await expect(opened.getByLabel("Tarefa")).toHaveValue("Aferição de pressão na feira");
    await opened.getByRole("radio", { name: "Feito" }).click();
    await opened.getByRole("button", { name: "Salvar" }).click();
    await expect.poll(() => titlesIn(column(page, "Feito"))).toEqual(["Aferição de pressão na feira"]);
    await expect
      .poll(async () => (await serverBoard(project.id)).find((t) => t.title.startsWith("Aferição"))?.done_at)
      .not.toBeNull();

    await page.reload();
    await expect.poll(() => titlesIn(column(page, "Feito"))).toEqual(["Aferição de pressão na feira"]);
    await expect.poll(() => titlesIn(column(page, "A fazer"))).toEqual(["Agendar visita à UBS"]);

    // Delete it.
    await card(page, "Aferição de pressão na feira").click();
    await page.getByRole("dialog", { name: "Tarefa" }).getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Tarefa excluída", { exact: true })).toBeVisible();
    await expect.poll(async () => (await serverBoard(project.id)).length).toBe(1);
  });

  test("quadro pelo teclado: reordenar na coluna e levar para outra", async ({ page, account }) => {
    const project = await seedProject(account);
    await seedTasks(account, project.id, [
      { title: "Folder", position: 1 },
      { title: "Termo", position: 2 },
      { title: "Planilha", status: "fazendo", position: 1 },
    ]);
    await page.goto("/extensao");
    const todo = column(page, "A fazer");
    await expect.poll(() => titlesIn(todo)).toEqual(["Folder", "Termo"]);

    const announced = page.locator('[id^="DndLiveRegion"]');
    await card(page, "Termo").focus();
    await page.keyboard.press("Space");
    // Picked up: dnd-kit says "Movendo…" and right away that it is over its own place.
    await expect(announced).toContainText("“Termo” sobre “Termo”");
    await page.keyboard.press("ArrowUp");
    await expect(announced).toContainText("“Termo” sobre “Folder”");
    await page.keyboard.press("Space");
    await expect.poll(() => titlesIn(todo)).toEqual(["Termo", "Folder"]);
    await expect
      .poll(async () => (await serverBoard(project.id)).map((t) => t.title))
      .toEqual(["Termo", "Folder", "Planilha"]);

    // Enter opens the card instead.
    await card(page, "Folder").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Tarefa" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Tarefa" })).toHaveCount(0);

    await card(page, "Folder").focus();
    await page.keyboard.press("Space");
    await expect(announced).toContainText("“Folder” sobre “Folder”");
    await page.keyboard.press("ArrowRight");
    // It joins Fazendo while still held (the announcement then says it is over its new place).
    await expect.poll(() => titlesIn(column(page, "Fazendo"))).toEqual(["Folder", "Planilha"]);
    await page.keyboard.press("Space");
    await expect.poll(() => titlesIn(column(page, "Fazendo"))).toContain("Folder");
    await expect
      .poll(async () => (await serverBoard(project.id)).find((t) => t.title === "Folder")?.status)
      .toBe("fazendo");
  });

  test("lateral com horas e próximo encontro; sem internet o quadro fica só para leitura", async ({
    page,
    account,
    context,
  }) => {
    const project = await seedProject(account, { name: "Hipertensão na comunidade", required_hours: 60 });
    await seedTasks(account, project.id, [{ title: "Folder", position: 1 }]);
    await seedHours(account, project.id, [
      // 32h50 in all (a registration is at most a day).
      { worked_on: addDays(today(), -14), minutes: 15 * 60, activity: "Visitas" },
      { worked_on: addDays(today(), -7), minutes: 15 * 60, activity: "Palestras" },
      { worked_on: today(), minutes: 2 * 60 + 50, activity: "Feira de saúde" },
    ]);
    const soon = new Date(Date.now() + 2 * 86_400_000);
    soon.setUTCHours(19, 0, 0, 0);
    await seedEvents(account, project.id, [
      { title: "Visita já feita", starts_at: new Date(Date.now() - 3 * 86_400_000).toISOString() },
      { title: "Reunião com a orientadora", place: "sala 12", starts_at: soon.toISOString() },
    ]);
    await page.goto("/extensao");

    const summary = page.getByRole("complementary", { name: "Resumo do projeto" });
    await expect(summary.getByText("32h", { exact: true })).toBeVisible();
    await expect(summary.getByText("de 60h exigidas")).toBeVisible();
    await expect(summary.getByRole("progressbar", { name: "Horas de extensão feitas" })).toHaveAttribute(
      "aria-valuenow",
      "55",
    );
    await expect(summary.getByText("Reunião com a orientadora · sala 12")).toBeVisible();
    await expect(summary.getByText(/16h$/)).toBeVisible();

    await context.setOffline(true);
    await expect(page.getByText("Sem internet: o quadro fica só para leitura")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nova tarefa" })).toBeDisabled();
    await card(page, "Folder").click();
    const sheet = page.getByRole("dialog", { name: "Tarefa" });
    await expect(sheet.getByText("O quadro precisa de internet para mudar.")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Salvar" })).toBeDisabled();
    await context.setOffline(false);
    await expect(sheet.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  test("arquivar e excluir o projeto", async ({ page, account }) => {
    const project = await seedProject(account, { name: "Saúde na escola" });
    await seedTasks(account, project.id, [{ title: "Folder", position: 1 }]);
    await page.goto("/extensao");
    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    await page.getByRole("button", { name: "Arquivar projeto" }).click();
    await expect(page.getByText("Arquivado", { exact: true })).toBeVisible();
    await expect.poll(async () => (await projectsOf(account))[0].archived_at).not.toBeNull();

    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    await page.getByRole("button", { name: "Excluir projeto" }).click();
    await page
      .getByRole("dialog", { name: "Excluir o projeto?" })
      .getByRole("button", { name: "Excluir projeto" })
      .click();
    await expect(page.getByRole("heading", { name: "Seu projeto de extensão" })).toBeVisible();
    await expect.poll(() => projectsOf(account)).toEqual([]);
    await expect.poll(() => serverBoard(project.id)).toEqual([]);
  });
});
