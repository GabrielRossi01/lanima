import { test as base, type Page } from "@playwright/test";
import { createAccount, signIn } from "./helpers/accounts";
import { seedHours, seedProject, seedTeam, teamOf } from "./helpers/extension";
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
  test("quem coordena: a equipe com as horas, o código novo e remover alguém", async ({ page, account, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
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
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);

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
