import { test as base, type Page } from "@playwright/test";
import { createAccount, signIn } from "./helpers/accounts";
import { expect, test } from "./helpers/fixtures";
import {
  classmate,
  groupExists,
  groupOf,
  hideFromRanking,
  seedDoneGoals,
  seedFocus,
  seedGroup,
} from "./helpers/groups";
import { describeHorizontalOverflow } from "./helpers/overflow";

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { overflow, report } = await page.evaluate(describeHorizontalOverflow);
  expect(overflow, `${label}: ${overflow}px de rolagem horizontal${report}`).toBeLessThanOrEqual(0);
}

test.describe("Grupo", () => {
  test("criar um grupo, administrar (nome, código novo) e sair: o grupo vazio some", async ({
    page,
    account,
    context,
    browserName,
  }) => {
    // Playwright's WebKit has no clipboard permissions: the copied text is read on Chromium only.
    if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/grupo");
    await expect(page.getByRole("heading", { name: "Criar um grupo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "O que o grupo vê" })).toBeVisible();
    await expectNoHorizontalScroll(page, "/grupo sem grupo");

    await page.getByRole("button", { name: "Criar grupo" }).click();
    await expect(page.getByText("Dê um nome para o grupo.")).toBeVisible();
    await page.getByLabel("Nome do grupo").fill("Biomedicina 3º semestre");
    await page.getByRole("button", { name: "Criar grupo" }).click();
    await expect(page.getByText("Biomedicina 3º semestre · 1 participante")).toBeVisible();
    const created = (await groupOf(account))!;
    expect(created.invite_code).toMatch(/^BIO-[A-Z2-9]{3}$/);
    expect(created.admin_id).toBe(account.id);

    await page.getByRole("button", { name: "Grupo", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Grupo" });
    await expect(sheet.getByText("Você administra este grupo.")).toBeVisible();
    await expect(sheet.getByText(created.invite_code)).toBeVisible();
    await sheet.getByRole("button", { name: "Copiar código" }).click();
    await expect(page.getByText("Código copiado", { exact: true })).toBeVisible();
    if (browserName === "chromium") {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(created.invite_code);
    }

    await sheet.getByLabel("Nome do grupo").fill("Bio · turma B");
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Nome do grupo salvo")).toBeVisible();
    await expect(page.getByText("Bio · turma B · 1 participante")).toBeVisible();

    await sheet.getByRole("button", { name: "Gerar código novo" }).click();
    await page
      .getByRole("dialog", { name: "Gerar um código novo?" })
      .getByRole("button", { name: "Gerar código" })
      .click();
    await expect(page.getByText("Código novo", { exact: true })).toBeVisible();
    await expect.poll(async () => (await groupOf(account))?.invite_code).not.toBe(created.invite_code);

    await sheet.getByRole("button", { name: "Sair do grupo" }).click();
    await page.getByRole("dialog", { name: "Sair do grupo?" }).getByRole("button", { name: "Sair do grupo" }).click();
    await expect(page.getByRole("heading", { name: "Criar um grupo" })).toBeVisible();
    // The last one out takes the group away.
    await expect.poll(() => groupExists(created.id)).toBe(false);
  });

  test("entrar com o código digitado de qualquer jeito; quem não administra só vê as pessoas e sai", async ({
    page,
    account,
  }) => {
    const ana = await classmate("Ana");
    const group = await seedGroup("Monitoria de Anatomia", [ana]);
    await page.goto("/grupo");

    const code = page.getByLabel("Código do grupo");
    await code.fill("zzz999");
    await expect(code).toHaveValue("ZZZ-999");
    await page.getByRole("button", { name: "Entrar no grupo" }).click();
    await expect(page.getByText("Nenhum grupo com este código.")).toBeVisible();

    await code.fill(group.invite_code.toLowerCase().replace("-", " "));
    await expect(code).toHaveValue(group.invite_code);
    await page.getByRole("button", { name: "Entrar no grupo" }).click();
    await expect(page.getByText("Monitoria de Anatomia · 2 participantes")).toBeVisible();
    expect((await groupOf(account))?.id).toBe(group.id);

    await page.getByRole("button", { name: "Grupo", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Grupo" });
    await expect(sheet.getByText("Administrado por Ana.")).toBeVisible();
    await expect(sheet.getByRole("region", { name: "Participantes" })).toContainText("Ana");
    await expect(sheet.getByRole("region", { name: "Participantes" })).toContainText("Você");
    await expect(sheet.getByLabel("Nome do grupo")).toHaveCount(0);
    await expect(sheet.getByRole("button", { name: /^Remover/ })).toHaveCount(0);

    await sheet.getByRole("button", { name: "Sair do grupo" }).click();
    await page.getByRole("dialog", { name: "Sair do grupo?" }).getByRole("button", { name: "Sair do grupo" }).click();
    await expect(page.getByRole("heading", { name: "Entrar com código" })).toBeVisible();
    expect(await groupOf(account)).toBeNull();
    expect(await groupExists(group.id)).toBe(true);
  });

  test("quem administra remove uma pessoa", async ({ page, account }) => {
    const bia = await classmate("Bia");
    await seedGroup("Bio 3º semestre", [account, bia]);
    await page.goto("/grupo");
    await page.getByRole("button", { name: "Grupo", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Grupo" });
    await expect(sheet.getByText("Se você sair, Bia passa a administrar.")).toBeVisible();
    await sheet.getByRole("button", { name: "Remover Bia do grupo" }).click();
    await page.getByRole("dialog", { name: "Remover Bia?" }).getByRole("button", { name: "Remover" }).click();
    await expect(page.getByText("Bia saiu do grupo")).toBeVisible();
    await expect(page.getByText("Bio 3º semestre · 1 participante")).toBeVisible();
    expect(await groupOf(bia)).toBeNull();
  });
});

const lineNames = (page: Page, list: string) =>
  page
    .getByRole("list", { name: list, exact: true })
    .getByRole("listitem")
    .evaluateAll((items) => items.map((li) => li.textContent ?? ""));

test.describe("Ranking", () => {
  test("pódio, sua linha com o que falta para o 1º, os outros; quem se oculta não aparece", async ({
    page,
    account,
  }) => {
    const [ana, bia, caio, duda, eva] = await Promise.all(
      ["Ana", "Bia", "Caio", "Duda", "Eva"].map((name) => classmate(name)),
    );
    await seedGroup("Bio 3º semestre", [ana, bia, caio, duda, eva, account]);
    // Points this week (São Paulo): focus 10/h and 3 for the day; a goal 5.
    await seedFocus(ana, 180); // 30 + 3
    await seedFocus(bia, 60); // 10 + 3
    await seedFocus(account, 30); // 5 + 3
    await seedDoneGoals(eva, 1); // 5
    await seedFocus(caio, 600); // hidden: not shown at all
    await hideFromRanking(caio);

    await page.goto("/grupo");
    const podium = page.getByRole("list", { name: "Pódio" });
    await expect(podium.getByRole("listitem")).toHaveCount(3);
    // The 1st in the middle: 2nd, 1st, 3rd from left to right.
    await expect
      .poll(() => lineNames(page, "Pódio"))
      .toEqual([
        expect.stringContaining("Bia"),
        expect.stringContaining("Ana"),
        expect.stringContaining("Você · Maria"),
      ]);
    await expect(podium).toContainText("33 pts");

    const ranking = page.getByRole("list", { name: "Ranking", exact: true });
    const mine = ranking.locator('li[aria-current="true"]');
    await expect(mine).toContainText("Você · Maria");
    await expect(mine).toContainText("Faltam 25 pts para o 1º");
    await expect(mine).toContainText("1 dia seguido · 0 metas · 0 testes · 30m de foco");
    await expect
      .poll(() => lineNames(page, "Ranking"))
      .toEqual([
        expect.stringContaining("Você · Maria"),
        // Position, the photo's initials, name, the line, points.
        expect.stringMatching(/^4EVEva.*1 meta.*5 pts$/),
        expect.stringMatching(/^5DUDuda.*0 pts$/),
      ]);
    await expect(page.getByText("Caio")).toHaveCount(0);
    await expectNoHorizontalScroll(page, "/grupo com ranking");

    await page.getByRole("radio", { name: "Semestre" }).click();
    await expect(page.getByRole("radio", { name: "Semestre" })).toHaveAttribute("aria-checked", "true");
    await expect(podium).toContainText("33 pts");

    // Início: top 3 + you.
    await page.goto("/inicio");
    const mini = page.getByRole("list", { name: "Ranking da semana" });
    await expect
      .poll(() => lineNames(page, "Ranking da semana"))
      .toEqual([
        expect.stringMatching(/1.*Ana.*33 pts/),
        expect.stringMatching(/2.*Bia.*13 pts/),
        expect.stringMatching(/3.*Você.*8 pts/),
      ]);
    await expect(mini.locator('li[aria-current="true"]')).toContainText("Você");
  });

  test("oculto do ranking: o aviso, e o Perfil traz a linha de volta", async ({ page, account }) => {
    const ana = await classmate("Ana");
    await seedGroup("Bio 3º semestre", [ana, account]);
    await seedFocus(ana, 60);
    await seedFocus(account, 120);
    await hideFromRanking(account);

    await page.goto("/grupo");
    await expect(page.getByText("Seu perfil está oculto do ranking")).toBeVisible();
    await expect(page.getByRole("list", { name: "Pódio" }).getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("list", { name: "Pódio" })).toContainText("Ana");

    await page.getByRole("link", { name: "Mudar em Perfil" }).click();
    const toggle = page.getByRole("switch", { name: "Aparecer no ranking" });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await page.goto("/grupo");
    await expect(page.getByText("Seu perfil está oculto do ranking")).toHaveCount(0);
    await expect
      .poll(() => lineNames(page, "Pódio"))
      .toEqual([expect.stringContaining("Ana"), expect.stringContaining("Você · Maria")]);
  });
});

test.describe("Convite e atividade", () => {
  base("convite aberto sem sessão: mostra o grupo e, depois de entrar, volta para ele", async ({ page }) => {
    const group = await seedGroup("Monitoria de Anatomia", [await classmate("Ana"), await classmate("Bia")]);
    const maria = await createAccount();
    const invite = `/entrar/${group.invite_code}`;

    // The link as someone typed it: lower case.
    await page.goto(`/entrar/${group.invite_code.toLowerCase()}`);
    await expect(page.getByRole("heading", { level: 1, name: "Monitoria de Anatomia" })).toBeVisible();
    await expect(page.getByText("2 participantes")).toBeVisible();
    await expect(page.getByText(group.invite_code, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Criar conta" })).toHaveAttribute(
      "href",
      `/criar-conta?proxima=${encodeURIComponent(invite)}`,
    );
    await expect(page.getByRole("link", { name: "Já tenho conta" })).toHaveAttribute(
      "href",
      `/entrar?proxima=${encodeURIComponent(invite)}`,
    );
    await expectNoHorizontalScroll(page, "convite sem sessão");

    // Signing in (as the e-mail's link does) comes back to the invite.
    await signIn(page, maria, invite);
    await page.getByRole("button", { name: "Entrar no grupo" }).click();
    await expect(page).toHaveURL(/\/grupo$/);
    await expect(page.getByText("Monitoria de Anatomia · 3 participantes")).toBeVisible();
    expect((await groupOf(maria))?.id).toBe(group.id);
  });

  test("convite com sessão: o próprio grupo, um código velho e a troca de grupo, avisada", async ({
    page,
    account,
  }) => {
    const mine = await seedGroup("Bio 3º semestre", [await classmate("Ana"), account]);
    const other = await seedGroup("Monitoria de Anatomia", [await classmate("Bia")]);

    await page.goto(`/entrar/${mine.invite_code}`);
    await expect(page.getByText("Você já está neste grupo.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Abrir o grupo" })).toBeVisible();

    await page.goto("/entrar/ZZZ-999");
    await expect(page.getByRole("heading", { name: "Este convite não vale mais" })).toBeVisible();

    await page.goto(`/entrar/${other.invite_code}`);
    await expect(page.getByText("Você já está no grupo “Bio 3º semestre”")).toBeVisible();
    await expectNoHorizontalScroll(page, "convite trocando de grupo");
    await page.getByRole("button", { name: "Trocar de grupo" }).click();
    await expect(page).toHaveURL(/\/grupo$/);
    await expect(page.getByText("Monitoria de Anatomia · 2 participantes")).toBeVisible();
    expect((await groupOf(account))?.id).toBe(other.id);
    // The group she left goes on with Ana.
    expect(await groupExists(mine.id)).toBe(true);
  });

  base("convite antes do cadastro: o código já vem preenchido no fim do onboarding", async ({ page }) => {
    const group = await seedGroup("Bio 3º semestre", [await classmate("Ana")]);
    const caio = await createAccount({ onboarded: false });
    const invite = `/entrar/${group.invite_code}`;
    await page.goto(invite);
    await expect(page.getByRole("heading", { level: 1, name: "Bio 3º semestre" })).toBeVisible();

    await signIn(page, caio, invite);
    await page.getByRole("link", { name: "Continuar o cadastro" }).click();
    await page.getByRole("button", { name: "Começar" }).click();
    await page.getByLabel("Como prefere que te chamem?").fill("Caio");
    await page.getByLabel("Semestre").selectOption("3");
    await page.getByRole("button", { name: "Bioquímica" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();

    const code = page.getByLabel("Código de convite (opcional)");
    await expect(code).toHaveValue(group.invite_code);
    await code.fill("ab");
    await page.getByRole("button", { name: "Concluir" }).click();
    await expect(page.getByText("O código tem 3 letras e 3 letras ou números")).toBeVisible();
    await code.fill(group.invite_code);
    await page.getByRole("button", { name: "Concluir" }).click();

    // iOS shows the install steps at the end; Android without a prompt goes straight on.
    const install = page.getByRole("dialog", { name: "Instalar o Lanima" });
    await expect(install.or(page.getByRole("heading", { level: 1, name: /, Caio$/ }))).toBeVisible();
    if (await install.isVisible()) await install.getByRole("button", { name: "Entendi" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    expect((await groupOf(caio))?.id).toBe(group.id);
    await expect(page.getByRole("list", { name: "Ranking da semana" })).toContainText("Você");
  });

  test("a atividade do grupo e o ranking se atualizam sozinhos", async ({ page, account }) => {
    const ana = await classmate("Ana");
    await seedGroup("Bio 3º semestre", [ana, account]);
    await page.goto("/grupo");
    const feed = page.getByRole("list", { name: "Atividade do grupo" });
    await expect(feed).toContainText("Ana entrou no grupo");
    await expect(feed).toContainText("Você entrou no grupo");
    await expect(page.getByRole("list", { name: "Pódio" })).toContainText("0 pts");

    // Ana studies on her phone; this screen is not reloaded. Realtime + the 1.5 s debounce: the
    // wait covers that path, it is not a retry.
    await seedFocus(ana, 60);
    await expect(feed).toContainText("Ana fez 1h de foco", { timeout: 10_000 });
    await expect(page.getByRole("list", { name: "Pódio" })).toContainText("13 pts");
    await expect(page.getByRole("list", { name: "Pódio" }).getByRole("listitem").nth(1)).toContainText("Ana");
  });
});
