import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { signIn } from "../../tests/e2e/helpers/accounts";
import { DATA, type Lang } from "./data";
import { handwriting, handwritingWidth } from "./handwriting";
import { demoPdf } from "./pdf";
import { record, type Device } from "./record";
import { seedDemo, type Demo } from "./seed";
import { either, leftoverPortuguese } from "./translate";

/**
 * The captures of section 3, one test per scene, in each language (project "pt" or "en"). Every
 * test seeds its own demo account. CAPTURE_SURVEY=1 lists the Portuguese left on English screens
 * instead of failing (to fill translations.ts).
 */

const langOf = (info: { project: { metadata: Record<string, unknown> } }) =>
  info.project.metadata.lang as Lang;

async function session(
  browser: Browser,
  demo: Demo,
  baseURL: string,
): Promise<BrowserContextOptions["storageState"]> {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await signIn(page, demo.account, "/inicio");
  const state = await context.storageState();
  await context.close();
  return state;
}

/** In English, nothing in Portuguese may be left on the screen (section 9). */
async function noPortuguese(page: Page, lang: Lang, where: string) {
  if (lang !== "en") return;
  const left = await leftoverPortuguese(page);
  if (process.env.CAPTURE_SURVEY) {
    if (left.length)
      console.log(
        `[pt em ${where}]\n${left.map((l) => `  ${JSON.stringify(l)}`).join("\n")}`,
      );
    return;
  }
  expect(left, `português na tela: ${where}`).toEqual([]);
}

/** Seeds, signs in and records one capture. */
function capture(
  title: string,
  options: {
    name: string;
    device?: Device;
    path: (demo: Demo) => string;
    ready: (page: Page, lang: Lang) => Promise<void>;
    run: (
      page: Page,
      ctx: { lang: Lang; demo: Demo; shot: (name: string) => Promise<void> },
    ) => Promise<void>;
  },
) {
  test(title, async ({ browser, baseURL }, info) => {
    const lang = langOf(info);
    const demo = await seedDemo(lang);
    const storageState = await session(browser, demo, baseURL!);
    await record({
      browser,
      lang,
      name: options.name,
      device: options.device ?? "ipad",
      storageState,
      baseURL: baseURL!,
      path: options.path(demo),
      ready: (page) => options.ready(page, lang),
      run: async (page, shot) => {
        await noPortuguese(page, lang, `${options.name} (início)`);
        await options.run(page, { lang, demo, shot });
        await noPortuguese(page, lang, `${options.name} (fim)`);
      },
    });
  });
}

const h1 = (page: Page) =>
  expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({
    timeout: 20_000,
  });

// 3. Início, then Matérias.
capture("03 Início e Matérias", {
  name: "03-materias-ipad",
  path: () => "/inicio",
  ready: async (page, lang) => {
    await h1(page);
    await expect(page.getByText(DATA[lang].goals[0].title)).toBeVisible();
  },
  run: async (page, { lang, shot }) => {
    await shot("inicio");
    await page.waitForTimeout(1500);
    await page
      .getByRole("navigation")
      .getByRole("link", { name: either("Matérias") })
      .first()
      .tap();
    await expect(
      page.getByRole("link", { name: new RegExp(DATA[lang].subjects[1].name) }),
    ).toBeVisible();
    await page.waitForTimeout(600);
    await noPortuguese(page, lang, "Matérias");
    await shot("materias");
    await page.waitForTimeout(2200);
  },
});

// 4a. A PDF sent in Arquivos, its pages being read.
capture("04a Envio do PDF", {
  name: "04a-envio-ipad",
  path: () => "/arquivos",
  ready: async (page) => {
    await h1(page);
    await expect(page.getByLabel(either("Escolher arquivos"))).toBeEnabled();
  },
  run: async (page, { lang, shot }) => {
    // A slower CPU, as a tablet reads: the "page 3 of 12" progress shows.
    const cdp = await page.context().newCDPSession(page);
    const pdf = await demoPdf(lang);
    await page
      .getByLabel(either("Enviar para"))
      .selectOption({ label: DATA[lang].subjects[0].name });
    await page.waitForTimeout(800);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
    await page.getByLabel(either("Escolher arquivos")).setInputFiles({
      name: pdf.name,
      mimeType: "application/pdf",
      buffer: pdf.buffer,
    });
    // The file's row, where the progress shows, is below the upload box.
    await expect(
      page.getByText(/Lendo página|Reading page/).first(),
    ).toBeVisible({ timeout: 20_000 });
    await page.mouse.move(800, 600);
    for (let i = 0; i < 10; i++) {
      await page.mouse.wheel(0, 45);
      await page.waitForTimeout(40);
    }
    await shot("lendo");
    // The reading shows in the video too: the start and end checks don't see it.
    await noPortuguese(page, lang, "04a lendo");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await expect(
      page.getByText(either("Pronto para resumir")).first(),
    ).toBeVisible({ timeout: 60_000 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await page.waitForTimeout(1200);
    await shot("pronto");
  },
});

// 4b. The summary, already made.
capture("04b Resumo", {
  name: "04b-resumo-ipad",
  path: (demo) => `/estudo/resumo/${demo.summaryId}`,
  ready: async (page, lang) => {
    await h1(page);
    await expect(
      page.getByText(DATA[lang].summary.topics[1].points[0]),
    ).toBeVisible();
  },
  run: async (page, { shot }) => {
    await shot("resumo");
    await page.waitForTimeout(1000);
    await page.mouse.move(700, 500);
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 30);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(1200);
    await shot("resumo-meio");
  },
});

// 4c. A quiz from the summary: content, then the levels.
capture("04c Configurar teste", {
  name: "04c-config-ipad",
  path: (demo) => `/estudo/resumo/${demo.summaryId}`,
  ready: async (page) => {
    await h1(page);
    await expect(
      page.getByRole("link", { name: either("Criar teste deste resumo") }),
    ).toBeVisible();
  },
  run: async (page, { lang, shot }) => {
    await page
      .getByRole("link", { name: either("Criar teste deste resumo") })
      .tap();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: either("Escolha o conteúdo"),
      }),
    ).toBeVisible();
    await page.waitForTimeout(900);
    // The middle screen shows in the video too: the start and end checks don't see it.
    await noPortuguese(page, lang, "04c conteúdo");
    await page
      .getByRole("complementary")
      .getByRole("button", { name: either("Continuar") })
      .tap();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: either("Configure o teste"),
      }),
    ).toBeVisible();
    await page.waitForTimeout(700);
    for (const level of ["Fácil", "Médio", "Difícil"]) {
      const group = page.getByRole("group", { name: new RegExp(level, "i") });
      await group.getByRole("button", { name: /Mais questões/ }).tap();
      await page.waitForTimeout(350);
    }
    await shot("niveis");
    await page.waitForTimeout(1200);
  },
});

// 4d. A question answered.
capture("04d Responder questão", {
  name: "04d-questao-ipad",
  path: (demo) => `/estudo/fazer?teste=${demo.testId}`,
  ready: async (page) => {
    await h1(page);
  },
  run: async (page, { lang, shot }) => {
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: either("Começar") }).tap();
    await expect(
      page.getByText(DATA[lang].test.questions[0].statement),
    ).toBeVisible();
    await page.waitForTimeout(900);
    await page.getByRole("radio", { name: /206/ }).tap();
    await page.waitForTimeout(500);
    await page
      .getByRole("button", { name: either("Confirmar resposta") })
      .tap();
    await expect(page.getByText(/Correta!|Correct!/)).toBeVisible();
    await shot("correta");
    await page.waitForTimeout(1600);
  },
});

// 5. The notebook: handwriting with the pen, then the highlighters.
capture("05 Caderno", {
  name: "05-caderno-ipad",
  path: (demo) => `/caderno/editar?pagina=${demo.notebookPageId}`,
  ready: async (page) => {
    await h1(page);
    await expect(page.getByTestId("papel")).toBeVisible();
  },
  run: async (page, { lang, shot }) => {
    const cdp = await page.context().newCDPSession(page);
    const paper = (await page.getByTestId("papel").boundingBox())!;
    const words = DATA[lang].handwriting;
    const size = 34;
    const x0 = paper.x + paper.width * 0.12;
    const y0 = paper.y + 170;
    const pen = { pointerType: "pen" as const, button: "left" as const };
    const draw = async (
      points: { x: number; y: number; pressure: number }[],
      pause: number,
    ) => {
      const [first, ...rest] = points;
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mousePressed",
        ...pen,
        x: first.x,
        y: first.y,
        force: first.pressure,
        clickCount: 1,
        buttons: 1,
      });
      for (const p of rest) {
        await cdp.send("Input.dispatchMouseEvent", {
          type: "mouseMoved",
          ...pen,
          x: p.x,
          y: p.y,
          force: p.pressure,
          buttons: 1,
        });
        await page.waitForTimeout(pause);
      }
      const last = points.at(-1)!;
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        ...pen,
        x: last.x,
        y: last.y,
        force: 0,
        clickCount: 1,
        buttons: 0,
      });
    };
    await page.waitForTimeout(600);
    for (const stroke of handwriting(words, x0, y0, size))
      await draw(stroke.points, 8);
    await page.waitForTimeout(500);
    await shot("escrito");

    const tool = async (name: string) => {
      const button = page.getByRole("button", {
        name: either(name),
        exact: true,
      });
      if (!(await button.isVisible()))
        await page
          .getByRole("button", { name: either("Mais ferramentas") })
          .tap();
      await button.tap();
    };
    const swatch = async (label: string) => {
      const button = page.getByRole("button", {
        name: new RegExp(`^Cor ${label}$`),
      });
      if (!(await button.isVisible()))
        await page.getByRole("button", { name: /^Cores:/ }).tap();
      await button.tap();
    };
    const sweep = (from: number, to: number, y: number) =>
      Array.from({ length: 16 }, (_, i) => ({
        x: from + ((to - from) * i) / 15,
        y,
        pressure: 0.6,
      }));
    const width = handwritingWidth(words, size);
    const firstWord = handwritingWidth(words.split(" ")[0], size);
    await tool("Marca-texto");
    await swatch("amarelo");
    await draw(sweep(x0 - 6, x0 + firstWord, y0 - size * 0.45), 14);
    await page.waitForTimeout(400);
    await swatch("rosa");
    await draw(
      sweep(x0 + firstWord + size * 0.3, x0 + width, y0 - size * 0.45),
      14,
    );
    await page.waitForTimeout(900);
    await shot("destacado");
  },
});

// 6. Focus: one theme after the other, the timer running.
capture("06 Modo foco", {
  name: "06-foco-ipad",
  path: () => "/foco",
  ready: async (page) => {
    await expect(
      page.getByRole("button", { name: either("Iniciar"), exact: true }),
    ).toBeVisible({ timeout: 20_000 });
  },
  run: async (page, { shot }) => {
    await page
      .getByRole("button", { name: "Chuva", exact: true })
      .or(page.getByRole("button", { name: "Rain", exact: true }))
      .tap();
    await page
      .getByRole("button", { name: either("Iniciar"), exact: true })
      .tap();
    await page.waitForTimeout(2800);
    await shot("chuva");
    await page.getByRole("button", { name: "Lo-fi", exact: true }).tap();
    await page.waitForTimeout(2800);
    await shot("lofi");
    await page.getByRole("button", { name: "Deep Focus", exact: true }).tap();
    await page.waitForTimeout(2800);
    await shot("deep");
  },
});

// 7. Atlas 3D: the model turns, the femur lights up, its panel slides in.
capture("07 Atlas 3D", {
  name: "07-atlas-ipad",
  path: () => "/atlas",
  ready: async (page) => {
    await h1(page);
    await expect(
      page.getByRole("button", { name: either("Fêmur") }).first(),
    ).toBeVisible({ timeout: 30_000 });
  },
  run: async (page, { shot }) => {
    const canvas = (await page.locator("canvas").first().boundingBox())!;
    const cx = canvas.x + canvas.width / 2;
    const cy = canvas.y + canvas.height / 2;
    await page.waitForTimeout(500);
    await page.mouse.move(cx - 160, cy);
    await page.mouse.down();
    for (let i = 0; i <= 30; i++) {
      await page.mouse.move(cx - 160 + i * 10, cy + Math.sin(i / 6) * 8);
      await page.waitForTimeout(25);
    }
    await page.mouse.up();
    await page.waitForTimeout(700);
    await page
      .getByRole("button", { name: either("Fêmur") })
      .first()
      .tap();
    await expect(
      page.getByRole("heading", { name: either("Fêmur") }),
    ).toBeVisible();
    await page.waitForTimeout(1500);
    await shot("femur");
  },
});

// 8. Group and ranking.
capture("08 Grupo e ranking", {
  name: "08-ranking-ipad",
  path: () => "/grupo",
  ready: async (page, lang) => {
    await h1(page);
    await expect(
      page.getByText(DATA[lang].classmates[0].name).first(),
    ).toBeVisible();
  },
  run: async (page, { shot }) => {
    await page.waitForTimeout(1200);
    await shot("ranking");
    await page.waitForTimeout(2000);
  },
});

// 9. Everywhere: the same Início on four devices.
for (const device of ["galaxy", "ipad", "iphone", "desktop"] as const) {
  capture(`09 Em todo lugar (${device})`, {
    name: `09-inicio-${device}`,
    device,
    path: () => "/inicio",
    ready: async (page, lang) => {
      await h1(page);
      await expect(page.getByText(DATA[lang].goals[0].title)).toBeVisible();
    },
    run: async (page, { shot }) => {
      await shot("inicio");
      await page.waitForTimeout(2200);
    },
  });
}
