import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Download, Page } from "@playwright/test";
import JSZip from "jszip";
import { todayIn } from "../../lib/dates/calendar";
import { adminClient, seedGoal, seedSubject } from "./helpers/accounts";
import { seedFile, seedHours, seedPhoto, seedProject, seedTeam } from "./helpers/extension";
import { expect, test } from "./helpers/fixtures";
import { classmate } from "./helpers/groups";
import { lineStroke, seedNotebook } from "./helpers/notebook";
import { settled } from "./helpers/motion";
import { smallTargets } from "./helpers/targets";

/** Opens "Exportar meus dados" from Perfil and waits for the sizes (her data was read). */
async function openExport(page: Page) {
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Exportar meus dados" }).click();
  const sheet = page.getByRole("dialog", { name: "Exportar meus dados" });
  await expect(sheet.getByRole("radio", { name: /Tudo/ })).toContainText("Cerca de");
  return sheet;
}

async function unzip(download: Download) {
  const path = await download.path();
  return JSZip.loadAsync(await readFile(path));
}

/** The files in the zip (JSZip also lists the folders). */
const filesIn = (zip: JSZip) => Object.keys(zip.files).filter((p) => !zip.files[p].dir);

async function rows(zip: JSZip, file: string): Promise<Record<string, unknown>[]> {
  const entry = zip.file(`dados/${file}.json`);
  expect(entry, `dados/${file}.json`).not.toBeNull();
  return JSON.parse(await entry!.async("string")) as Record<string, unknown>[];
}

test.describe("Exportar meus dados", () => {
  test("só os dados: o JSON dela, sem arquivos e sem nada de outra conta", async ({ page, account }) => {
    const subject = await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
    await seedGoal(account, { title: "Revisar ossos do crânio", date: "2026-12-01", subject_id: subject.id });
    await seedFile(account, "Aula 3.pdf", null);
    const other = await classmate("Ana");
    await seedSubject(other, { name: "Matéria de outra pessoa", color: "rosa" });

    const sheet = await openExport(page);
    await sheet.getByRole("radio", { name: /Só os dados/ }).click();
    await expect(sheet.getByRole("radio", { name: /Só os dados/ })).toHaveAttribute("aria-checked", "true");
    await expect(sheet.getByText("Arquivos que você enviou (fica de fora)")).toBeVisible();
    await sheet.getByRole("button", { name: "Exportar" }).click();

    const done = page.getByRole("dialog", { name: "Seus dados estão prontos" });
    // The day on her clock (the browser's São Paulo), not the test machine's (UTC in CI).
    const name = `lanima-dados-${todayIn(new Date())}.zip`;
    await expect(done.getByRole("list", { name: "Partes" }).getByRole("listitem")).toContainText([`${name}Dados ·`]);
    const download = page.waitForEvent("download");
    await done.getByRole("button", { name: `Baixar ${name}` }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(name);
    await expect(done.getByRole("button", { name: `Baixada: ${name}` })).toBeVisible();

    const zip = await unzip(file);
    const paths = filesIn(zip);
    expect(paths).toContain("LEIA-ME.txt");
    expect(paths.every((p) => p === "LEIA-ME.txt" || p.startsWith("dados/"))).toBe(true);

    const subjects = await rows(zip, "materias");
    expect(subjects.map((s) => s.name)).toEqual(["Anatomia Humana"]);
    expect((await rows(zip, "metas")).map((g) => g.title)).toEqual(["Revisar ossos do crânio"]);
    // The file's row goes, the file itself doesn't.
    expect((await rows(zip, "arquivos")).map((f) => f.name)).toEqual(["Aula 3.pdf"]);
    const profile = await rows(zip, "perfil");
    expect(profile).toHaveLength(1);
    expect(profile[0].id).toBe(account.id);
    expect(JSON.stringify(subjects)).not.toContain(other.id);

    await done.getByRole("button", { name: "Concluir" }).click();
    await expect(done).toBeHidden();
  });

  test("tudo: arquivos por matéria, caderno em PDF e da extensão só o que é dela", async ({ page, account }) => {
    const subject = await seedSubject(account, { name: "Bioquímica", color: "rosa" });
    const fileId = await seedFile(account, "Enzimas.pdf", null);
    await adminClient().from("files").update({ subject_id: subject.id }).eq("id", fileId).throwOnError();
    await seedNotebook(account, {
      title: "Ciclo de Krebs",
      subjectId: subject.id,
      pages: [{ strokes: [lineStroke("s1", 200)] }, { strokes: [lineStroke("s2", 300)] }],
    });

    const ana = await classmate("Ana");
    const project = await seedProject(account, { name: "Saúde na praça" });
    await seedTeam(project.id, [ana]);
    await seedPhoto(account, project.id, "Montagem da tenda");
    await seedPhoto(ana, project.id, "Foto da Ana");
    await seedHours(account, project.id, [{ minutes: 90, activity: "Folder", worked_on: "2026-11-28" }]);
    await seedHours(ana, project.id, [{ minutes: 120, activity: "Reunião", worked_on: "2026-11-29" }]);

    const sheet = await openExport(page);
    await expect(sheet.getByRole("radio", { name: /Tudo/ })).toHaveAttribute("aria-checked", "true");
    await expect(sheet.getByRole("radio", { name: /Tudo/ })).toContainText("1 arquivo");
    await sheet.getByRole("button", { name: "Exportar" }).click();

    const done = page.getByRole("dialog", { name: "Seus dados estão prontos" });
    await expect(done.getByText(/Dados, 1 caderno, 1 arquivo e 1 foto/)).toBeVisible({ timeout: 30_000 });
    const download = page.waitForEvent("download");
    await done.getByRole("button", { name: /^Baixar lanima-dados-/ }).click();
    const zip = await unzip(await download);

    const pdf = zip.file("cadernos/Ciclo de Krebs.pdf");
    expect(pdf).not.toBeNull();
    expect((await pdf!.async("string")).startsWith("%PDF")).toBe(true);
    expect(await zip.file("arquivos/Bioquímica/Enzimas.pdf")?.async("string")).toContain("%PDF");

    const photos = filesIn(zip).filter((p) => p.startsWith("extensao/Saúde na praça/fotos/"));
    expect(photos).toHaveLength(1);
    expect(photos[0]).toMatch(/\.png$/);
    expect((await rows(zip, "extensao-fotos")).map((p) => p.caption)).toEqual(["Montagem da tenda"]);
    expect((await rows(zip, "extensao-horas")).map((h) => h.activity)).toEqual(["Folder"]);
    expect((await rows(zip, "extensao-projetos")).map((p) => p.name)).toEqual(["Saúde na praça"]);
    expect(await rows(zip, "paginas-do-caderno")).toHaveLength(2);

    const leiaMe = await zip.file("LEIA-ME.txt")!.async("string");
    expect(leiaMe).toContain("cada caderno em PDF");
    expect(leiaMe).not.toContain("Não foi possível incluir");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`a folha passa no axe e nos alvos de toque, tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
      page,
      account,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await seedFile(account, "Aula 1.pdf", null);
      const problems = async () => {
        await settled(page);
        const result = await new AxeBuilder({ page })
          .include("dialog[open]")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
          .analyze();
        return [
          // With where and what (axe's summary), so a CI failure says which text and colors.
          ...result.violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} → ${n.failureSummary ?? ""}`).join(" | ")}`,
          ),
          ...(await page.evaluate(smallTargets, "dialog[open]")),
        ];
      };

      const sheet = await openExport(page);
      expect(await problems()).toEqual([]);
      await sheet.getByRole("button", { name: "Exportar" }).click();
      const done = page.getByRole("dialog", { name: "Seus dados estão prontos" });
      await expect(done.getByRole("button", { name: /^Baixar / })).toBeVisible({ timeout: 30_000 });
      expect(await problems()).toEqual([]);
    });
  }

  test("um arquivo que sumiu do armazenamento fica de fora e o LEIA-ME diz qual", async ({ page, account }) => {
    const fileId = await seedFile(account, "Sumiu.pdf", null);
    const { data } = await adminClient().from("files").select("storage_path").eq("id", fileId).single().throwOnError();
    await adminClient().storage.from("files").remove([data.storage_path]);

    const sheet = await openExport(page);
    await sheet.getByRole("button", { name: "Exportar" }).click();
    const done = page.getByRole("dialog", { name: "Seus dados estão prontos" });
    await expect(done.getByText("1 item ficou de fora: o LEIA-ME.txt diz qual.")).toBeVisible({ timeout: 30_000 });
    const download = page.waitForEvent("download");
    await done.getByRole("button", { name: /^Baixar lanima-dados-/ }).click();
    const zip = await unzip(await download);
    expect(await zip.file("LEIA-ME.txt")!.async("string")).toContain("Não foi possível incluir:\r\n- Sumiu.pdf");
    expect(filesIn(zip).some((p) => p.endsWith("Sumiu.pdf"))).toBe(false);
  });
});
