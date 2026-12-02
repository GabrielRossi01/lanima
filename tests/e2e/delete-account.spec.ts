import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { adminClient, seedSubject } from "./helpers/accounts";
import { seedFile, seedProject, seedTeam, teamOf } from "./helpers/extension";
import { expect, test } from "./helpers/fixtures";
import { classmate, seedGroup } from "./helpers/groups";
import { codeFrom, latestEmailTo } from "./helpers/mailpit";
import { settled } from "./helpers/motion";
import { smallTargets } from "./helpers/targets";

async function openDelete(page: Page) {
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Excluir conta" }).click();
  const sheet = page.getByRole("dialog", { name: "Excluir sua conta?" });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Types the word and asks for the code; returns the code from the e-mail. */
async function askForCode(page: Page, email: string) {
  const sheet = page.getByRole("dialog", { name: "Excluir sua conta?" });
  await sheet.getByLabel("Para confirmar, digite EXCLUIR").fill("excluir");
  const sentAfter = Date.now() - 1000;
  await sheet.getByRole("button", { name: "Enviar código" }).click();
  // If the e-mail is refused, the sheet says why under the field: show it in the failure.
  const code = page.getByRole("dialog", { name: "Digite o código" });
  const field = sheet.getByLabel("Para confirmar, digite EXCLUIR");
  await expect(code.or(sheet.locator("input[aria-invalid=true]"))).toBeVisible();
  if (!(await code.isVisible())) {
    throw new Error(
      `O código não foi enviado: ${await field.getAttribute("aria-describedby").then((id) => page.locator(`[id="${id}"]`).textContent())}`,
    );
  }
  return codeFrom(await latestEmailTo(email, sentAfter));
}

test.describe("Excluir conta", () => {
  test("com EXCLUIR e o código do e-mail: some tudo dela, o projeto e o grupo ficam com a Bia", async ({
    page,
    account,
  }) => {
    await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
    const fileId = await seedFile(account, "Aula 1.pdf", null);
    const bia = await classmate("Bia");
    const project = await seedProject(account, { name: "Saúde na praça" });
    await seedTeam(project.id, [bia]);
    const group = await seedGroup("Turma", [account, bia]);

    const sheet = await openDelete(page);
    const send = sheet.getByRole("button", { name: "Enviar código" });
    await expect(send).toBeDisabled();
    await sheet.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUI");
    await expect(send).toBeDisabled();
    const code = await askForCode(page, account.email);

    const confirm = page.getByRole("dialog", { name: "Digite o código" });
    await expect(confirm.getByRole("button", { name: /Reenviar código em \d+s/ })).toBeDisabled();
    await confirm.getByLabel("Código do e-mail").fill(code);
    await confirm.getByRole("button", { name: "Excluir minha conta" }).click();

    await expect(page.getByText("Sua conta foi excluída")).toBeVisible();
    await expect(page).toHaveURL(/\/entrar/);

    const { data } = await adminClient().auth.admin.getUserById(account.id);
    expect(data.user).toBeNull();
    const rows = await adminClient().from("subjects").select("id").eq("user_id", account.id).throwOnError();
    expect(rows.data).toEqual([]);
    const stored = await adminClient().storage.from("files").list(account.id);
    expect(stored.data ?? []).toEqual([]);
    expect((await adminClient().from("files").select("id").eq("id", fileId).throwOnError()).data).toEqual([]);
    expect((await teamOf(project.id)).coordinator).toBe(bia.id);
    const { data: groupRow } = await adminClient().from("groups").select("admin_id").eq("id", group.id).single();
    expect(groupRow?.admin_id).toBe(bia.id);
  });

  test("código errado: nada é excluído", async ({ page, account }) => {
    await seedSubject(account, { name: "Bioquímica", color: "rosa" });
    await openDelete(page);
    const code = await askForCode(page, account.email);
    const wrong = code.replace(/\d$/, (d) => String((Number(d) + 1) % 10));

    const confirm = page.getByRole("dialog", { name: "Digite o código" });
    await confirm.getByLabel("Código do e-mail").fill(wrong);
    await confirm.getByRole("button", { name: "Excluir minha conta" }).click();
    await expect(confirm.getByText("Código inválido ou expirado")).toBeVisible();

    const { data } = await adminClient().auth.admin.getUserById(account.id);
    expect(data.user?.id).toBe(account.id);
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Perfil e configurações" })).toBeVisible();
  });

  test("“Exportar meus dados” antes, pela própria folha", async ({ page, account }) => {
    expect(account.id).toBeTruthy(); // Signed in.
    const sheet = await openDelete(page);
    await sheet.getByRole("button", { name: "Exportar meus dados" }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("dialog", { name: "Exportar meus dados" })).toBeVisible();
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`as duas etapas passam no axe e nos alvos de toque, tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
      page,
      account,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const problems = async () => {
        await settled(page);
        const result = await new AxeBuilder({ page })
          .include("dialog[open]")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
          .analyze();
        return [
          ...result.violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} → ${n.failureSummary ?? ""}`).join(" | ")}`,
          ),
          ...(await page.evaluate(smallTargets, "dialog[open]")),
        ];
      };
      await openDelete(page);
      expect(await problems()).toEqual([]);
      await askForCode(page, account.email);
      expect(await problems()).toEqual([]);
    });
  }
});
