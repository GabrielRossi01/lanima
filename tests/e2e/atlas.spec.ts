import type { Page } from "@playwright/test";
import { expect, test } from "./helpers/fixtures";
import { describeHorizontalOverflow } from "./helpers/overflow";

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { overflow, report } = await page.evaluate(describeHorizontalOverflow);
  expect(overflow, `${label}: ${overflow}px de rolagem horizontal${report}`).toBeLessThanOrEqual(0);
}

const panel = (page: Page) => page.getByRole("complementary", { name: "Estrutura" });
const stage = (page: Page) => page.getByRole("region", { name: /^Modelo:/ });

test.describe("Atlas 3D", () => {
  test("camadas, tocar numa estrutura, o painel com os fatos e os botões do modelo", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    await page.goto("/atlas");
    await expect(page.getByRole("heading", { level: 1, name: "Atlas 3D" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Ossos" })).toHaveAttribute("aria-checked", "true");
    await expect(stage(page).locator("canvas")).toBeVisible();
    await expect(stage(page).getByText("Arraste para girar · pinça para zoom · toque num ponto")).toBeVisible();
    await expectNoHorizontalScroll(page, "/atlas");
    // The featured structures keep a label on the model, inside the stage.
    for (const name of ["Crânio", "Úmero", "Fêmur"]) {
      await expect(stage(page).getByRole("button", { name })).toBeInViewport();
    }

    // A labelled structure on the model.
    await stage(page).getByRole("button", { name: "Fêmur" }).click();
    await expect(panel(page).getByRole("heading", { name: "Fêmur" })).toBeVisible();
    await expect(panel(page).getByRole("list", { name: "Fatos sobre Fêmur" }).getByRole("listitem")).toHaveText([
      "Maior e mais longo osso do corpo",
      "Articula com o quadril e com a tíbia",
      "Faz parte do esqueleto apendicular",
    ]);
    await expect(page).toHaveURL(/camada=ossos&estrutura=femur/);
    await panel(page).getByRole("button", { name: "Fechar a estrutura" }).click();
    await expect(panel(page).getByRole("heading", { name: "Nesta camada" })).toBeVisible();

    // The model's buttons.
    for (const name of ["Girar modelo", "Aproximar", "Afastar"])
      await stage(page).getByRole("button", { name }).click();
    const xray = stage(page).getByRole("button", { name: "Modo raio-x" });
    await xray.click();
    await expect(xray).toHaveAttribute("aria-pressed", "true");

    // Other layers: the neuron and the tissues, chosen from the list too.
    await page.getByRole("radio", { name: "Células" }).click();
    await expect(stage(page).getByRole("button", { name: "Dendritos" })).toBeVisible();
    await panel(page).getByRole("button", { name: "Bainha de mielina" }).click();
    await expect(panel(page).getByRole("heading", { name: "Bainha de mielina" })).toBeVisible();
    await expect(panel(page)).toContainText("Os nós de Ranvier permitem a condução saltatória");

    await stage(page).getByRole("button", { name: "Camadas" }).click();
    await stage(page).getByRole("list", { name: "Camadas" }).getByRole("button", { name: "Tecidos" }).click();
    await expect(page.getByRole("radio", { name: "Tecidos" })).toHaveAttribute("aria-checked", "true");
    await stage(page).getByRole("button", { name: "Tecido ósseo" }).click();
    await expect(panel(page)).toContainText("Compacto: organizado em ósteons");
  });

  test("tocar no próprio modelo seleciona a estrutura", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    await page.goto("/atlas?camada=celulas");
    const canvas = stage(page).locator("canvas");
    await expect(canvas).toBeVisible();
    await expect(stage(page).getByRole("button", { name: "Axônio" })).toBeVisible();
    // Taps across the middle of the stage (the neuron lies down on a tablet and stands up on a
    // phone) until one lands on the model: the structure under it opens in the panel.
    const box = (await canvas.boundingBox())!;
    // Only parts without a label on the model: a tap on a label (a button) wouldn't prove this.
    const neuron = /^(Núcleo|Bainha de mielina|Terminais axônicos)$/;
    let picked: string | null = null;
    for (const fx of [0.5, 0.42, 0.34, 0.58, 0.26]) {
      for (const fy of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
        const heading = panel(page).getByRole("heading", { level: 2 });
        picked = (await heading.textContent()) ?? null;
        if (picked && neuron.test(picked)) break;
      }
      if (picked && neuron.test(picked)) break;
    }
    expect(picked).toMatch(neuron);
  });

  test("buscar estrutura em qualquer camada, e o link direto", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    await page.goto("/atlas?camada=celulas");
    const search = page.getByRole("searchbox", { name: "Buscar estrutura" });
    await search.fill("deltoi");
    await page
      .getByRole("list", { name: "Estruturas encontradas" })
      .getByRole("button", { name: /Deltoide/ })
      .click();
    await expect(page.getByRole("radio", { name: "Músculos" })).toHaveAttribute("aria-checked", "true");
    await expect(panel(page).getByRole("heading", { name: "Deltoide" })).toBeVisible();
    await expect(search).toHaveValue("");

    await search.fill("xyz");
    await expect(page.getByText("Nenhuma estrutura com esse nome.")).toBeVisible();

    await page.goto("/atlas?camada=ossos&estrutura=axonio");
    // The structure decides the layer.
    await expect(page.getByRole("radio", { name: "Células" })).toHaveAttribute("aria-checked", "true");
    await expect(panel(page).getByRole("heading", { name: "Axônio" })).toBeVisible();
  });

  test("em 2D, os mesmos pontos; a escolha fica no aparelho", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    await page.goto("/atlas");
    await stage(page).getByRole("button", { name: "Ver em 2D" }).click();
    await expect(stage(page).getByRole("img", { name: "Esqueleto de frente" })).toBeVisible();
    await expect(stage(page).locator("canvas")).toHaveCount(0);
    await stage(page).getByRole("button", { name: "Patela" }).click();
    await expect(panel(page).getByRole("heading", { name: "Patela" })).toBeVisible();
    await expectNoHorizontalScroll(page, "/atlas em 2D");

    await page.reload();
    await expect(stage(page).getByRole("img", { name: "Esqueleto de frente" })).toBeVisible();
    await page.getByRole("radio", { name: "Tecidos" }).click();
    await expect(stage(page).getByRole("img", { name: "Seis tipos de tecido" })).toBeVisible();
    await stage(page).getByRole("button", { name: "Ver em 3D" }).click();
    await expect(stage(page).locator("canvas")).toBeVisible();
  });

  test("sem WebGL, o Atlas abre em 2D e avisa", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        if (kind.startsWith("webgl")) return null;
        return (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof original;
    });
    await page.goto("/atlas");
    await expect(stage(page).getByText(/Mostrando em 2D: este aparelho não abre o modelo 3D/)).toBeVisible();
    await expect(stage(page).getByRole("button", { name: "Tentar o 3D" })).toBeVisible();
    await expect(stage(page).getByRole("img", { name: "Esqueleto de frente" })).toBeVisible();
    await stage(page).getByRole("button", { name: "Fêmur" }).click();
    await expect(panel(page).getByRole("heading", { name: "Fêmur" })).toBeVisible();
  });
});
