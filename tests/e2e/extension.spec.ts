import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Download, Locator, Page } from "@playwright/test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { addDays, formatDate, todayIn } from "../../lib/dates/calendar";
import { shortDay, zonedIso } from "../../lib/extension/model";
import { expect, test } from "./helpers/fixtures";
import {
  projectFiles,
  projectsOf,
  seedEvents,
  seedHours,
  seedProject,
  seedTasks,
  serverBoard,
  serverEvents,
  serverHours,
  serverPhotos,
  storedPhotos,
} from "./helpers/extension";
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

test.describe("Horas de extensão", () => {
  test("registrar no campo sem internet: fica na fila, conta no total, abre de novo offline e sobe quando a rede volta", async ({
    page,
    context,
    account,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Precache do service worker verificado no Chromium (o WebKit do CI não o completa).",
    );
    const project = await seedProject(account, { name: "Hipertensão na comunidade", required_hours: 60 });
    const [task] = await seedTasks(account, project.id, [{ title: "Aferição de pressão na feira", position: 1 }]);
    await seedHours(account, project.id, [{ worked_on: addDays(today(), -7), minutes: 600, activity: "Visitas" }]);
    await page.goto("/extensao");
    const summary = page.getByRole("complementary", { name: "Resumo do projeto" });
    await expect(summary.getByText("10h", { exact: true })).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
    await page.waitForFunction(async () => Boolean(await caches.match("/extensao")), null, { timeout: 30_000 });

    await context.setOffline(true);
    await summary.getByRole("button", { name: "Registrar horas" }).click();
    const sheet = page.getByRole("dialog", { name: "Registrar horas" });
    await expect(sheet.getByText("O registro fica guardado no aparelho")).toBeVisible();
    await sheet.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(sheet.getByText("Conte o que foi feito.")).toBeVisible();
    await expect(sheet.getByText("Registre pelo menos 1 minuto.")).toBeVisible();
    await sheet.getByLabel("Horas").fill("3");
    await sheet.getByLabel("Minutos").fill("30");
    // Picking the card fills in what was done.
    await sheet.getByLabel("Tarefa do quadro (opcional)").selectOption({ label: task.title });
    await expect(sheet.getByLabel("Atividade")).toHaveValue(task.title);
    await sheet.getByRole("button", { name: "Registrar 3h30" }).click();
    await expect(page.getByText("3h30 guardadas no aparelho")).toBeVisible();
    await expect(summary.getByText("13h", { exact: true })).toBeVisible();
    await expect(summary.getByText("1 registro na fila")).toBeVisible();
    expect(await serverHours(project.id)).toHaveLength(1);

    // Closed and opened again, still offline: it is still there.
    await page.reload();
    await expect(summary.getByText("13h", { exact: true })).toBeVisible();
    await expect(summary.getByText("1 registro na fila")).toBeVisible();

    await context.setOffline(false);
    await expect
      .poll(() => serverHours(project.id), { timeout: 20_000 })
      .toMatchObject([
        { minutes: 600, activity: "Visitas", task_id: null },
        { minutes: 210, activity: task.title, task_id: task.id, worked_on: today() },
      ]);
    await expect(summary.getByText("1 registro na fila")).toHaveCount(0);
    await expect(summary.getByText("13h", { exact: true })).toBeVisible();
  });

  test("ver todos os registros e excluir um", async ({ page, account }) => {
    const project = await seedProject(account);
    await seedHours(account, project.id, [
      { worked_on: addDays(today(), -9), minutes: 120, activity: "Treinamento com a orientadora" },
      { worked_on: addDays(today(), -2), minutes: 180, activity: "Visita à UBS do bairro" },
    ]);
    await page.goto("/extensao");
    await page.getByRole("button", { name: "Registrar horas" }).click();
    const sheet = page.getByRole("dialog", { name: "Registrar horas" });
    await expect(sheet.getByRole("region", { name: "Últimos registros" })).toContainText("Visita à UBS do bairro");
    await sheet.getByRole("button", { name: "Ver os 2 registros" }).click();

    const all = page.getByRole("dialog", { name: "Suas horas registradas" });
    await expect(all.getByText("5h no total · 60h exigidas")).toBeVisible();
    await all.getByRole("button", { name: "Excluir 2h de “Treinamento com a orientadora”" }).click();
    await expect(all.getByText("3h no total · 60h exigidas")).toBeVisible();
    await expect
      .poll(async () => (await serverHours(project.id)).map((h) => h.activity))
      .toEqual(["Visita à UBS do bairro"]);
  });
});

test.describe("Cronograma", () => {
  // The schedule is in São Paulo's time even on a device set to another zone.
  test.use({ timezoneId: "Asia/Tokyo" });

  test("marcar, editar e excluir encontros; a linha de hoje e a entrega final", async ({ page, account }) => {
    const due = addDays(today(), 17);
    const project = await seedProject(account, { name: "Saúde na praça", due_date: due });
    await seedTasks(account, project.id, [
      { title: "Folder", position: 1 },
      { title: "Relatório parcial", status: "feito", position: 1 },
    ]);
    await seedEvents(account, project.id, [
      {
        title: "Treinamento com a orientadora",
        kind: "reuniao",
        starts_at: zonedIso(addDays(today(), -10), "14:00"),
      },
    ]);
    await page.goto("/extensao");
    await page.getByRole("tab", { name: "Cronograma" }).click();
    await expect(page.getByText("Entrega final do projeto")).toBeVisible();
    const delivery = page.getByRole("complementary", { name: "Resumo do cronograma" });
    await expect(delivery.getByText("17", { exact: true })).toBeVisible();
    await expect(delivery.getByText("1 tarefa ainda não feita")).toBeVisible();

    await page.getByRole("button", { name: "Novo encontro" }).click();
    const sheet = page.getByRole("dialog", { name: "Novo encontro" });
    await sheet.getByLabel("Nome").fill("Visita à UBS do bairro");
    await sheet.getByRole("radio", { name: "Visita" }).click();
    const day = addDays(today(), 2);
    await sheet.getByLabel("Data").fill(formatDate(day));
    await sheet.getByLabel("Início").fill("11:30");
    await sheet.getByLabel("Fim (opcional)").fill("09:00");
    await sheet.getByRole("button", { name: "Marcar" }).click();
    await expect(sheet.getByText("O fim vem depois do começo.")).toBeVisible();
    await sheet.getByLabel("Início").fill("09:00");
    await sheet.getByLabel("Fim (opcional)").fill("11:30");
    await sheet.getByLabel("Local (opcional)").fill("UBS Vila Nova");
    await sheet.getByRole("button", { name: "Marcar" }).click();

    const visit = page.getByRole("button", { name: /Visita à UBS do bairro/ });
    await expect(visit).toContainText("9h às 11h30 · UBS Vila Nova");
    await expect(visit).toContainText("Visita");
    await expect
      .poll(() => serverEvents(project.id))
      .toMatchObject([
        { title: "Treinamento com a orientadora" },
        {
          title: "Visita à UBS do bairro",
          kind: "visita",
          // 9h in São Paulo is 12h UTC.
          starts_at: expect.stringContaining(`${day}T12:00:00`),
          ends_at: expect.stringContaining(`${day}T14:30:00`),
          place: "UBS Vila Nova",
        },
      ]);
    // The "Hoje" line sits between what is done and what comes.
    const order = await page
      .locator("ol > li")
      .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? el.textContent?.slice(0, 20)));
    expect(order.indexOf("Hoje")).toBeGreaterThan(order.findIndex((t) => t?.includes("Treinamento")));
    expect(order.indexOf("Hoje")).toBeLessThan(order.findIndex((t) => t?.includes("Visita")));

    // Edit, then delete.
    await visit.click();
    const opened = page.getByRole("dialog", { name: "Encontro" });
    await expect(opened.getByLabel("Início")).toHaveValue("09:00");
    await opened.getByLabel("Início").fill("10:00");
    await opened.getByRole("button", { name: "Salvar" }).click();
    await expect(visit).toContainText("10h às 11h30");
    await visit.click();
    await page.getByRole("dialog", { name: "Encontro" }).getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Encontro excluído", { exact: true })).toBeVisible();
    await expect.poll(async () => (await serverEvents(project.id)).length).toBe(1);

    // The board's side column shows the next one (none coming now).
    await page.getByRole("tab", { name: "Quadro" }).click();
    await expect(page.getByText("Nenhum encontro marcado.")).toBeVisible();
  });
});

const fixture = (name: string) => join(__dirname, "..", "fixtures", "files", name);
/** Two different photos (the same picture, saved as two files). */
const twoPhotos = () => {
  const buffer = readFileSync(fixture("livro-pagina.png"));
  return [
    { name: "barraca.png", mimeType: "image/png", buffer },
    { name: "fila.png", mimeType: "image/png", buffer },
  ];
};
const galleryPicker = (page: Page) => page.getByLabel("Escolher fotos para a galeria");
const queuedTiles = (page: Page) =>
  page
    .getByRole("tabpanel")
    .getByRole("button", { name: /^Abrir foto/ })
    .filter({ hasText: "Na fila" });

test.describe("Galeria", () => {
  test("sem internet as fotos ficam na fila, aparecem na hora, resistem a fechar o app e sobem quando a rede volta", async ({
    page,
    context,
    account,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Precache do service worker verificado no Chromium (o WebKit do CI não o completa).",
    );
    const project = await seedProject(account);
    await page.goto("/extensao");
    await expect(page.getByRole("heading", { level: 1, name: project.name })).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30_000 });
    await page.waitForFunction(async () => Boolean(await caches.match("/extensao")), null, { timeout: 30_000 });

    await context.setOffline(true);
    await galleryPicker(page).setInputFiles(twoPhotos());
    await expect(page.getByText("2 fotos adicionadas")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Galeria" })).toHaveAttribute("aria-selected", "true");
    await expect(queuedTiles(page)).toHaveCount(2);
    // The pictures show from the device.
    await expect(page.getByRole("tabpanel").locator('img[src^="blob:"]')).toHaveCount(2);
    expect(await serverPhotos(project.id)).toEqual([]);

    await page.reload();
    await page.getByRole("tab", { name: "Galeria" }).click();
    await expect(queuedTiles(page)).toHaveCount(2);

    await context.setOffline(false);
    await expect
      .poll(async () => (await serverPhotos(project.id)).filter((p) => p.uploaded_at !== null).length, {
        timeout: 30_000,
      })
      .toBe(2);
    const sent = await serverPhotos(project.id);
    // Compressed on the device (the original PNG is bigger), and the files are in the bucket.
    expect(sent.every((p) => ["image/webp", "image/jpeg"].includes(p.mime_type))).toBe(true);
    expect((await storedPhotos(account)).sort()).toEqual(sent.map((p) => p.id).sort());
    await expect(queuedTiles(page)).toHaveCount(0);
    await expect(page.getByRole("tabpanel").locator("img")).toHaveCount(2);
  });

  test("visualizador: legenda, passar de foto e excluir; excluir o projeto apaga os arquivos", async ({
    page,
    account,
  }) => {
    const project = await seedProject(account);
    await page.goto("/extensao");
    await galleryPicker(page).setInputFiles(twoPhotos());
    await expect
      .poll(async () => (await serverPhotos(project.id)).filter((p) => p.uploaded_at !== null).length, {
        timeout: 30_000,
      })
      .toBe(2);

    await page.getByRole("button", { name: "Abrir foto: sem legenda" }).first().click();
    const viewer = page.getByRole("dialog", { name: "Foto da galeria" });
    await expect(viewer.getByText("1 de 2")).toBeVisible();
    await viewer.getByLabel("Legenda").fill("Barraca de aferição");
    await viewer.getByRole("button", { name: "Salvar legenda" }).click();
    await expect(page.getByText("Legenda salva")).toBeVisible();
    await expect
      .poll(async () => (await serverPhotos(project.id)).map((p) => p.caption).filter(Boolean))
      .toEqual(["Barraca de aferição"]);

    await viewer.getByRole("button", { name: "Próxima foto" }).click();
    await expect(viewer.getByText("2 de 2")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(viewer.getByText("1 de 2")).toBeVisible();
    await expect(viewer.getByLabel("Legenda")).toHaveValue("Barraca de aferição");
    // A swipe to the left shows the next one (the finger and the pen go the same way).
    const picture = (await viewer.getByRole("img").boundingBox())!;
    const y = picture.y + picture.height / 2;
    await page.mouse.move(picture.x + picture.width * 0.7, y);
    await page.mouse.down();
    await page.mouse.move(picture.x + picture.width * 0.2, y, { steps: 6 });
    await page.mouse.up();
    await expect(viewer.getByText("2 de 2")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(viewer.getByText("1 de 2")).toBeVisible();

    await viewer.getByRole("button", { name: "Excluir foto" }).click();
    await page
      .getByRole("dialog", { name: "Excluir esta foto?" })
      .getByRole("button", { name: "Excluir foto" })
      .click();
    await expect(page.getByText("Foto excluída", { exact: true })).toBeVisible();
    await expect.poll(async () => (await serverPhotos(project.id)).length).toBe(1);
    await expect.poll(async () => (await storedPhotos(account)).length).toBe(1);
    await expect(viewer.getByText("1 de 1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();

    await page.getByRole("tab", { name: "Quadro" }).click();
    await expect(
      page.getByRole("complementary", { name: "Resumo do projeto" }).getByRole("button", { name: "1 foto" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    await page.getByRole("button", { name: "Excluir projeto" }).click();
    await page
      .getByRole("dialog", { name: "Excluir o projeto?" })
      .getByRole("button", { name: "Excluir projeto" })
      .click();
    await expect(page.getByRole("heading", { name: "Seu projeto de extensão" })).toBeVisible();
    await expect.poll(() => storedPhotos(account)).toEqual([]);
  });
});

test.describe("Documentos do projeto", () => {
  test("enviar pelo projeto, ligar e desligar arquivos de Arquivos", async ({ page, account }) => {
    const project = await seedProject(account);
    await page.goto("/extensao");
    await page.getByRole("tab", { name: "Documentos" }).click();
    await expect(page.getByRole("heading", { name: "Nenhum documento no projeto" })).toBeVisible();

    await page.getByLabel("Escolher arquivos").setInputFiles(fixture("anatomia-slides.pdf"));
    await expect(page.getByText("Arquivo enviado", { exact: true })).toBeVisible();
    await expect.poll(() => projectFiles(project.id)).toEqual(["anatomia-slides.pdf"]);
    // A table from the tablet up, a list on the phone: the one on screen.
    await expect(
      page.getByRole("tabpanel").getByText("anatomia-slides.pdf").filter({ visible: true }).first(),
    ).toBeVisible();

    // Out of the project: it stays in Arquivos.
    await page.getByRole("button", { name: "Ligar de Arquivos" }).click();
    const sheet = page.getByRole("dialog", { name: "Ligar de Arquivos" });
    await sheet.getByRole("checkbox", { name: /anatomia-slides\.pdf/ }).uncheck();
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("heading", { name: "Nenhum documento no projeto" })).toBeVisible();
    await expect.poll(() => projectFiles(project.id)).toEqual([]);

    await page.getByRole("button", { name: "Ligar de Arquivos" }).click();
    await sheet.getByRole("checkbox", { name: /anatomia-slides\.pdf/ }).check();
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect.poll(() => projectFiles(project.id)).toEqual(["anatomia-slides.pdf"]);

    await page.goto("/arquivos");
    await expect(page.getByText("anatomia-slides.pdf").filter({ visible: true }).first()).toBeVisible();
  });
});

/** Playwright's WebKit reports spaces in download names as "_". */
const downloadName = (download: Download) => download.suggestedFilename().replace(/_/g, " ");

async function pdfText(download: Download): Promise<string> {
  const data = new Uint8Array(await readFile((await download.path())!));
  expect(new TextDecoder().decode(data.slice(0, 5))).toBe("%PDF-");
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  return pages.join(" ").replace(/\s+/g, " ");
}

test.describe("Relatório, busca e Início", () => {
  test("relatório em PDF com horas, tarefas concluídas e a foto com legenda", async ({ page, account }) => {
    const project = await seedProject(account, { name: "Saúde na praça", advisor: "Profa. Lima" });
    await seedTasks(account, project.id, [
      { title: "Relatório parcial", status: "feito", label: "Entrega", label_color: "lilas", position: 1 },
      { title: "Folder", position: 1 },
    ]);
    await seedHours(account, project.id, [
      { worked_on: addDays(today(), -7), minutes: 180, activity: "Visita à UBS do bairro" },
    ]);
    await page.goto("/extensao");
    await galleryPicker(page).setInputFiles([twoPhotos()[0]]);
    await expect
      .poll(async () => (await serverPhotos(project.id)).filter((p) => p.uploaded_at !== null).length, {
        timeout: 30_000,
      })
      .toBe(1);
    await page.getByRole("button", { name: "Abrir foto: sem legenda" }).click();
    const viewer = page.getByRole("dialog", { name: "Foto da galeria" });
    await viewer.getByLabel("Legenda").fill("Barraca de aferição");
    await viewer.getByRole("button", { name: "Salvar legenda" }).click();
    await expect(page.getByText("Legenda salva")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar relatório em PDF" }).click();
    const report = await download;
    expect(downloadName(report)).toBe("Relatório Saúde na praça.pdf");
    const text = await pdfText(report);
    expect(text).toContain("Saúde na praça");
    expect(text).toContain("Orientação: Profa. Lima");
    expect(text).toContain("3h de 60h exigidas (5%)");
    expect(text).toContain("Visita à UBS do bairro 3h");
    expect(text).toMatch(/Relatório parcial .*Entrega · concluída em/);
    expect(text).toContain("1 tarefa ainda em andamento.");
    expect(text).toContain(`Barraca de aferição · ${formatDate(today())}`);
  });

  test("a busca do Início encontra tarefas e encontros, e abre o projeto na aba certa", async ({ page, account }) => {
    await seedProject(account, { name: "Outro projeto" });
    const project = await seedProject(account, { name: "Saúde na praça" });
    await seedTasks(account, project.id, [{ title: "Termo de consentimento", label: "Ética", label_color: "lilas" }]);
    await seedEvents(account, project.id, [
      { title: "Palestra na escola estadual", kind: "acao", starts_at: zonedIso(addDays(today(), 5), "10:00") },
    ]);
    await page.goto("/inicio");
    const search = page.getByRole("searchbox");
    await search.fill("termo consentimento");
    const task = page.getByRole("link", { name: /Termo de consentimento/ });
    await expect(task).toContainText("Saúde na praça · A fazer · Ética");
    await task.click();
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Quadro" })).toHaveAttribute("aria-selected", "true");

    await page.goto("/inicio");
    await page.getByRole("searchbox").fill("palestra escola");
    await page.getByRole("link", { name: /Palestra na escola estadual/ }).click();
    await expect(page.getByRole("tab", { name: "Cronograma" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
  });

  test("o Início mostra o próximo encontro dos projetos em uso", async ({ page, account }) => {
    const archived = await seedProject(account, { name: "Projeto antigo", archived_at: new Date().toISOString() });
    await seedEvents(account, archived.id, [
      { title: "Encontro de um projeto arquivado", starts_at: zonedIso(addDays(today(), 1), "09:00") },
    ]);
    await page.goto("/inicio");
    await expect(page.getByRole("heading", { name: /Bom dia|Boa tarde|Boa noite/ })).toBeVisible();
    await expect(page.getByText("Extensão · próximo encontro")).toHaveCount(0);

    const project = await seedProject(account, { name: "Saúde na praça" });
    await seedEvents(account, project.id, [
      { title: "Reunião com a orientadora", place: "sala 12", starts_at: zonedIso(addDays(today(), 2), "16:00") },
    ]);
    await page.reload();
    const card = page.locator("section").filter({ hasText: "Extensão · próximo encontro" });
    await expect(card).toContainText("Reunião com a orientadora · sala 12 · Saúde na praça");
    await expect(card).toContainText("16h");
    await card.getByRole("link", { name: "Abrir cronograma" }).click();
    await expect(page.getByRole("tab", { name: "Cronograma" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
  });
});
