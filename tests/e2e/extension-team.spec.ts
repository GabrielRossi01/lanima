import { readFile } from "node:fs/promises";
import { test as base, type Download, type Page } from "@playwright/test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { adminClient, createAccount, signIn } from "./helpers/accounts";
import {
  assigneesOf,
  moveTask,
  seedAssignees,
  seedFile,
  seedHours,
  seedPhoto,
  seedProject,
  seedTasks,
  seedTeam,
  serverHours,
  teamOf,
} from "./helpers/extension";
import { expect, test } from "./helpers/fixtures";
import { classmate } from "./helpers/groups";
import { describeHorizontalOverflow } from "./helpers/overflow";

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { overflow, report } = await page.evaluate(describeHorizontalOverflow);
  expect(overflow, `${label}: ${overflow}px de rolagem horizontal${report}`).toBeLessThanOrEqual(0);
}

const people = (page: Page) => page.getByRole("list", { name: "Pessoas da equipe" });
const openTeam = (page: Page) => page.getByRole("tab", { name: "Equipe" }).click();

test.describe("Equipe da extensão", () => {
  test("quem coordena: a equipe com as horas, o código novo e remover alguém", async ({
    page,
    account,
    context,
    browserName,
  }) => {
    // Playwright's WebKit has no clipboard permissions: the copied text is read on Chromium only.
    if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const bia = await classmate("Bia");
    const project = await seedProject(account, { name: "Hipertensão na comunidade", advisor: "Profa. Lima" });
    await seedTeam(project.id, [bia]);
    await seedHours(account, project.id, [{ worked_on: "2026-11-20", minutes: 120, activity: "Reunião" }]);
    await seedHours(bia, project.id, [{ worked_on: "2026-11-21", minutes: 90, activity: "Folder" }]);

    await page.goto("/extensao");
    await expect(page.getByText("Equipe de 2 · Orientação: Profa. Lima")).toBeVisible();
    await openTeam(page);
    const list = people(page);
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByRole("listitem").first()).toContainText("Você · Maria");
    await expect(list.getByRole("listitem").first()).toContainText("Coordena");
    await expect(list.getByRole("listitem").first()).toContainText("2h de 60h");
    await expect(list.getByRole("listitem").nth(1)).toContainText("Bia");
    await expect(list.getByRole("listitem").nth(1)).toContainText("1h30 de 60h");
    await expect(page.getByText("Equipe: 3h30 registradas")).toBeVisible();
    await expect(page.getByText("Se você sair, Bia passa a coordenar.")).toBeVisible();
    await expectNoHorizontalScroll(page, "aba Equipe");

    const { code } = await teamOf(project.id);
    // The invite card (a toast repeats the code once it is copied or renewed).
    const invite = page.getByRole("complementary", { name: "Convite e saída" });
    await expect(invite.getByText(code!, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Copiar código" }).click();
    await expect(page.getByText("Código copiado")).toBeVisible();
    if (browserName === "chromium") {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    }
    // On a phone the toast sits over "Gerar código novo" (a tap there hits the toast): closed first.
    await page.getByRole("button", { name: "Dispensar aviso" }).click();
    await expect(page.getByText("Código copiado")).toBeHidden();

    await page.getByRole("button", { name: "Gerar código novo" }).click();
    await page
      .getByRole("dialog", { name: "Gerar código novo?" })
      .getByRole("button", { name: "Gerar código novo" })
      .click();
    await expect.poll(async () => (await teamOf(project.id)).code).not.toBe(code);
    const renewed = (await teamOf(project.id)).code!;
    await expect(invite.getByText(renewed, { exact: true })).toBeVisible();
    expect(renewed).toMatch(/^HIP-[A-Z2-9]{3}$/);

    await page.getByRole("button", { name: "Remover Bia do projeto" }).click();
    await page.getByRole("dialog", { name: "Remover Bia?" }).getByRole("button", { name: "Remover" }).click();
    await expect(page.getByText("Bia saiu da equipe")).toBeVisible();
    await expect(list.getByRole("listitem")).toHaveCount(1);
    expect((await teamOf(project.id)).members).toEqual([account.id]);
    // Her hours stay, with her name.
    await expect(page.getByText("Saíram do projeto e deixaram horas registradas: Bia (1h30).")).toBeVisible();
  });

  test("membro: entra com o código, não muda o que é da coordenação, e sai", async ({ page, account }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    const { code } = await teamOf(project.id);

    await page.goto("/extensao");
    const field = page.getByLabel("Código do projeto");
    await field.fill("zzz999");
    await expect(field).toHaveValue("ZZZ-999");
    await page.getByRole("button", { name: "Entrar com código" }).click();
    await expect(page.getByText("Nenhum projeto com este código.")).toBeVisible();
    await field.fill(code!.toLowerCase().replace("-", " "));
    await page.getByRole("button", { name: "Entrar com código" }).click();
    await expect(page.getByText("Você entrou na equipe")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Equipe" })).toHaveAttribute("aria-selected", "true");
    expect((await teamOf(project.id)).members).toEqual([ana.id, account.id]);

    const list = people(page);
    await expect(list.getByRole("listitem").first()).toContainText("Você · Maria");
    await expect(list.getByRole("listitem").nth(1)).toContainText("Ana");
    await expect(list.getByRole("listitem").nth(1)).toContainText("Coordena");
    await expect(page.getByRole("button", { name: /^Remover/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Gerar código novo" })).toHaveCount(0);

    await page.getByRole("button", { name: "Mais ações do projeto" }).click();
    const menu = page.getByRole("dialog", { name: "Ações do projeto" });
    await expect(menu.getByText("Só quem coordena o projeto muda os dados dele, arquiva ou exclui.")).toBeVisible();
    await expect(menu.getByRole("button", { name: "Editar projeto" })).toHaveCount(0);
    await expect(menu.getByRole("button", { name: "Excluir projeto" })).toHaveCount(0);
    await menu.getByRole("button", { name: "Sair do projeto" }).click();
    await page
      .getByRole("dialog", { name: "Sair do projeto?" })
      .getByRole("button", { name: "Sair do projeto" })
      .click();
    await expect(page.getByText("Você saiu do projeto")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Seu projeto de extensão" })).toBeVisible();
    expect((await teamOf(project.id)).members).toEqual([ana.id]);
  });

  test("quem coordena sozinha: sair exclui o projeto", async ({ page, account }) => {
    const project = await seedProject(account, { name: "Projeto solo" });
    // Opened by a link: on a phone the strip of tabs scrolls so the chosen one shows.
    await page.goto("/extensao?aba=equipe");
    await expect(page.getByRole("tab", { name: "Equipe" })).toHaveAttribute("aria-selected", "true");
    // 0.9: the tab's underline sits 1 px over the strip's border (-mb-px), clipped by the strip.
    await expect(page.getByRole("tab", { name: "Equipe" })).toBeInViewport({ ratio: 0.9 });
    await expect(page.getByText("Você é a única pessoa da equipe: sair exclui o projeto.")).toBeVisible();
    await page.getByRole("button", { name: "Sair e excluir o projeto" }).click();
    await page
      .getByRole("dialog", { name: "Excluir o projeto?" })
      .getByRole("button", { name: "Excluir projeto" })
      .click();
    await expect(page.getByRole("heading", { name: "Seu projeto de extensão" })).toBeVisible();
    expect((await teamOf(project.id)).coordinator).toBeNull();
  });
});

test.describe("Quadro da equipe", () => {
  test("responsáveis nos cartões, o quadro ao vivo, e só as suas horas e fotos", async ({ page, account }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Hipertensão na comunidade" });
    await seedTeam(project.id, [account]);
    const [folder] = await seedTasks(ana, project.id, [{ title: "Folder educativo", status: "a_fazer", position: 1 }]);
    await seedAssignees(project.id, folder.id, [ana]);
    await seedHours(ana, project.id, [{ worked_on: "2026-11-20", minutes: 120, activity: "Reunião" }]);
    await seedHours(account, project.id, [{ worked_on: "2026-11-21", minutes: 90, activity: "Folder" }]);
    await seedPhoto(ana, project.id, "Barraca de aferição");

    await page.goto("/extensao");
    const folderCard = page.getByRole("button", { name: /^Folder educativo/ });
    await expect(folderCard).toHaveAccessibleName("Folder educativo, responsável: Ana");
    // Hers, and the team's.
    await expect(page.getByText("Suas horas de extensão")).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Horas de extensão feitas" })).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    await expect(page.getByText("Equipe: 3h30 registradas")).toBeVisible();

    // She takes the folder too.
    await folderCard.click();
    const sheet = page.getByRole("dialog", { name: "Tarefa" });
    await expect(sheet.getByRole("button", { name: "Ana" })).toHaveAttribute("aria-pressed", "true");
    await sheet.getByRole("button", { name: "Você" }).click();
    await expect(sheet.getByRole("button", { name: "Você" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByText("Criada por Ana.")).toBeVisible();
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect(folderCard).toHaveAccessibleName(/responsáveis: (Ana e você|você e Ana)$/);
    expect(await assigneesOf(folder.id)).toEqual([account.id, ana.id].sort());

    // Ana moves it on her phone, and adds a card: this screen follows without reloading.
    // (Realtime and its 0.8 s debounce: the wait covers that path, it is not a retry.)
    await moveTask(folder.id, "feito");
    await seedTasks(ana, project.id, [{ title: "Cartaz da feira", status: "a_fazer", position: 2 }]);
    const done = page.getByRole("region", { name: "Feito", exact: true });
    await expect(done.getByRole("button", { name: /^Folder educativo/ })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: /^Cartaz da feira/ })).toBeVisible({ timeout: 10_000 });

    // Her registrations only: the hours of Ana are not hers to delete.
    await page.getByRole("button", { name: "Registrar horas" }).click();
    const hours = page.getByRole("dialog", { name: "Registrar horas" });
    await expect(hours.getByText("Somam nas suas horas: 1h de 60h exigidas.")).toBeVisible();
    await hours.getByRole("button", { name: "Ver o registro" }).click();
    const mine = page.getByRole("dialog", { name: "Suas horas registradas" });
    await expect(mine.getByRole("button", { name: /^Excluir/ })).toHaveCount(1);
    await expect(mine.getByText("Reunião")).toHaveCount(0);
    await mine.getByRole("button", { name: "Fechar" }).click();

    // The photo of Ana: seen, never deleted or captioned by her.
    await page.getByRole("tab", { name: "Galeria" }).click();
    await page.getByRole("button", { name: "Abrir foto: Barraca de aferição" }).click();
    const viewer = page.getByRole("dialog", { name: "Foto da galeria" });
    await expect(viewer.getByText(/· Foto de Ana$/)).toBeVisible();
    await expect(viewer.getByText("Barraca de aferição", { exact: true })).toBeVisible();
    await expect(viewer.getByRole("button", { name: "Excluir foto" })).toHaveCount(0);
    await expect(viewer.getByLabel("Legenda")).toHaveCount(0);
  });

  test("fora da equipe com horas na fila: o registro não fica preso", async ({ page, account, context }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    await seedTeam(project.id, [account]);
    await page.goto("/extensao");
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();

    await context.setOffline(true);
    await page.getByRole("button", { name: "Registrar horas" }).click();
    const sheet = page.getByRole("dialog", { name: "Registrar horas" });
    await sheet.getByLabel("Horas").fill("2");
    await sheet.getByLabel("Atividade").fill("Visita à UBS");
    await sheet.getByRole("button", { name: "Registrar 2h" }).click();
    await expect(page.getByText("2h guardadas no aparelho")).toBeVisible();

    // Meanwhile Ana removes her from the team.
    await adminClient()
      .from("extension_members")
      .delete()
      .eq("project_id", project.id)
      .eq("user_id", account.id)
      .then(({ error }) => {
        if (error) throw error;
      });
    await context.setOffline(false);
    await expect(page.getByText("Um registro de horas não foi aceito")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/você não está mais na equipe/)).toBeVisible();
    expect(await serverHours(project.id)).toEqual([]);
    // Out of the queue: not stuck, not sent again.
    await expect(page.getByText(/registros? na fila/)).toHaveCount(0);
  });
});

async function pdfText(download: Download): Promise<string> {
  const data = new Uint8Array(await readFile((await download.path())!));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  return pages.join(" ").replace(/\s+/g, " ");
}

test.describe("Documentos, relatório e busca da equipe", () => {
  test("os documentos da equipe abrem para todos e não entram nos seus Arquivos", async ({ page, account }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    await seedTeam(project.id, [account]);
    await seedFile(ana, "Roteiro da feira.pdf", project.id);
    await seedFile(ana, "Prova de Anatomia.pdf", null);

    await page.goto("/extensao?aba=documentos");
    const docs = page.getByRole("list", { name: "Documentos da equipe" });
    await expect(docs.getByRole("listitem")).toHaveCount(1);
    await expect(docs).toContainText("Roteiro da feira.pdf");
    await expect(docs).toContainText("enviado por Ana");
    await expect(page.getByText("Prova de Anatomia.pdf")).toHaveCount(0);
    // The test browser takes a PDF in a new tab as a download (the tab stays blank): the link it
    // opens is kept, and fetched to see the server hands the file to someone of the team.
    await page.evaluate(() => {
      window.open = (url) => {
        (window as unknown as { opened: string }).opened = String(url);
        return null;
      };
    });
    await docs.getByRole("button", { name: "Abrir" }).click();
    const opened = await expect
      .poll(() => page.evaluate(() => (window as unknown as { opened?: string }).opened ?? ""))
      .toMatch(/\/storage\/v1\/object\/sign\/files\//)
      .then(() => page.evaluate(() => (window as unknown as { opened: string }).opened));
    const file = await page.request.get(opened);
    expect(file.status()).toBe(200);
    expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");

    // Arquivos is hers only.
    await page.goto("/arquivos");
    await expect(page.getByRole("heading", { level: 1, name: "Arquivos" })).toBeVisible();
    await expect(page.getByText("Roteiro da feira.pdf")).toHaveCount(0);
  });

  test("relatório: só as minhas horas, ou a equipe toda com o nome de cada um", async ({ page, account }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    await seedTeam(project.id, [account]);
    await seedHours(ana, project.id, [
      { worked_on: "2026-11-20", minutes: 120, activity: "Reunião com a orientadora" },
    ]);
    await seedHours(account, project.id, [{ worked_on: "2026-11-21", minutes: 90, activity: "Folder" }]);

    await page.goto("/extensao");
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
    const openSheet = async () => {
      await page.getByRole("button", { name: "Mais ações do projeto" }).click();
      await page
        .getByRole("dialog", { name: "Ações do projeto" })
        .getByRole("button", { name: "Relatório em PDF" })
        .click();
      return page.getByRole("dialog", { name: "Relatório em PDF" });
    };

    let sheet = await openSheet();
    await expect(sheet.getByRole("radio", { name: /Só as minhas horas · 1h30/ })).toBeChecked();
    let download = page.waitForEvent("download");
    await sheet.getByRole("button", { name: "Baixar PDF" }).click();
    let text = await pdfText(await download);
    expect(text).toContain("Horas de extensão · Maria");
    expect(text).toContain("1h30 de 60h exigidas (3%)");
    expect(text).not.toContain("Reunião com a orientadora");

    sheet = await openSheet();
    await sheet.getByRole("radio", { name: /Equipe toda · 3h30/ }).check();
    download = page.waitForEvent("download");
    await sheet.getByRole("button", { name: "Baixar PDF" }).click();
    text = await pdfText(await download);
    expect(text).toContain("Horas da equipe");
    expect(text).toContain("3h30 registradas por 2 pessoas");
    expect(text).toContain("Ana · Reunião com a orientadora 2h");
    expect(text).toContain("Maria · Folder 1h30");
  });

  test("a busca encontra as tarefas da equipe", async ({ page, account }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    await seedTeam(project.id, [account]);
    await seedTasks(ana, project.id, [{ title: "Termo de consentimento", status: "a_fazer", position: 1 }]);
    await page.goto("/inicio");
    await page.getByRole("searchbox").fill("termo consentimento");
    const task = page.getByRole("link", { name: /Termo de consentimento/ });
    await expect(task).toContainText("Saúde na praça · A fazer");
    await task.click();
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();
  });
});

test.describe("Convite para o projeto", () => {
  base("sem sessão: mostra o projeto e, depois de entrar, volta para ele e entra na equipe", async ({ page }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Hipertensão na comunidade", advisor: "Profa. Lima" });
    const { code } = await teamOf(project.id);
    const maria = await createAccount();
    const invite = `/entrar/projeto/${code}`;

    await page.goto(invite.toLowerCase());
    await expect(page.getByRole("heading", { level: 1, name: "Hipertensão na comunidade" })).toBeVisible();
    await expect(page.getByText("Orientação: Profa. Lima")).toBeVisible();
    await expect(page.getByText("1 pessoa na equipe")).toBeVisible();
    await expect(page.getByRole("link", { name: "Já tenho conta" })).toHaveAttribute(
      "href",
      `/entrar?proxima=${encodeURIComponent(invite)}`,
    );
    await expectNoHorizontalScroll(page, "convite do projeto");

    await signIn(page, maria, invite);
    await page.getByRole("button", { name: "Entrar no projeto" }).click();
    await expect(page).toHaveURL(/\/extensao\?projeto=.+&aba=equipe$/);
    await expect(people(page).getByRole("listitem")).toHaveCount(2);
    expect((await teamOf(project.id)).members).toEqual([ana.id, maria.id]);

    await page.goto(invite);
    await expect(page.getByText("Você já está nesta equipe.")).toBeVisible();
    await page.goto("/entrar/projeto/ZZZ-999");
    await expect(page.getByRole("heading", { name: "Este convite não vale mais" })).toBeVisible();
  });

  base("antes do cadastro: o código do projeto já vem no fim do onboarding", async ({ page }) => {
    const ana = await classmate("Ana");
    const project = await seedProject(ana, { name: "Saúde na praça" });
    const { code } = await teamOf(project.id);
    const caio = await createAccount({ onboarded: false });
    const invite = `/entrar/projeto/${code}`;
    await page.goto(invite);
    await expect(page.getByRole("heading", { level: 1, name: "Saúde na praça" })).toBeVisible();

    await signIn(page, caio, invite);
    await page.getByRole("link", { name: "Continuar o cadastro" }).click();
    await page.getByRole("button", { name: "Começar" }).click();
    await page.getByLabel("Como prefere que te chamem?").fill("Caio");
    await page.getByLabel("Semestre").selectOption("3");
    await page.getByRole("button", { name: "Bioquímica" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByLabel("Código de convite (opcional)")).toHaveValue(code!);
    await page.getByRole("button", { name: "Concluir" }).click();

    const install = page.getByRole("dialog", { name: "Instalar o Lanima" });
    await expect(install.or(page.getByRole("heading", { level: 1, name: /, Caio$/ }))).toBeVisible();
    if (await install.isVisible()) await install.getByRole("button", { name: "Entendi" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    expect((await teamOf(project.id)).members).toEqual([ana.id, caio.id]);
  });
});
