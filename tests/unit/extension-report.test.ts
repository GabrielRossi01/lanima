// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { PDF_FONT_FILES } from "@/lib/extract/vendor";
import { zonedIso } from "@/lib/extension/model";
import { extensionReportPdf, type ReportInput } from "@/lib/extension/report";
import { woffToTtf } from "../../scripts/woff-to-ttf.mjs";

const modules = join(__dirname, "..", "..", "node_modules");
const font = (from: string) => woffToTtf(new Uint8Array(readFileSync(join(modules, from))));
const fonts = {
  serif: font(PDF_FONT_FILES.serif.from),
  sans: font(PDF_FONT_FILES.sans.from),
  sansBold: font(PDF_FONT_FILES.sansBold.from),
};

async function texts(data: Uint8Array): Promise<string[]> {
  const doc = await pdfjs.getDocument({
    data,
    standardFontDataUrl: join(modules, "pdfjs-dist", "standard_fonts") + "/",
  }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    out.push(
      content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " "),
    );
  }
  return out;
}

/** A 2×2 red PNG. */
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP4z8DAwMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

const input: ReportInput = {
  project: { name: "Hipertensão na comunidade", advisor: "Profa. Lima", due_date: "2026-12-15", required_hours: 60 },
  generatedOn: "28 de novembro de 2026",
  hours: [
    { worked_on: "2026-11-28", minutes: 210, activity: "Aferição de pressão na feira de saúde" },
    { worked_on: "2026-11-21", minutes: 180, activity: "Visita à UBS do bairro" },
  ],
  done: [
    { title: "Relatório parcial", label: "Entrega", done_at: "2026-11-10T15:00:00Z" },
    { title: "Treinamento com a orientadora", label: null, done_at: "2026-11-14T18:00:00Z" },
  ],
  open: 3,
  photos: [
    { caption: "Barraca de aferição", taken_at: zonedIso("2026-11-28", "08:12"), image: { bytes: PNG, kind: "png" } },
    { caption: null, taken_at: zonedIso("2026-11-21", "09:30"), image: { bytes: PNG, kind: "png" } },
    { caption: "Fila de atendimento", taken_at: zonedIso("2026-11-28", "09:40"), image: { bytes: PNG, kind: "png" } },
  ],
  missingPhotos: 1,
};

describe("relatório do projeto de extensão", () => {
  it("traz as horas com o total, as tarefas concluídas e as fotos com legenda", async () => {
    const bytes = await extensionReportPdf(input, fonts);
    // pdf.js takes over (and empties) the bytes it reads: a copy for it.
    const all = (await texts(bytes.slice())).join(" ");
    expect(all).toContain("Hipertensão na comunidade");
    expect(all).toContain("Orientação: Profa. Lima · Entrega final: 15/12/2026 · Gerado em 28 de novembro de 2026");
    expect(all).toContain("6h30 de 60h exigidas (11%)");
    // Oldest first, with the total.
    expect(all.indexOf("21/11/2026")).toBeLessThan(all.indexOf("28/11/2026"));
    expect(all).toContain("Visita à UBS do bairro 3h");
    expect(all).toContain("Total 6h30");
    expect(all).toMatch(/Relatório parcial .*Entrega · concluída em 10\/11\/2026/);
    expect(all).toContain("3 tarefas ainda em andamento.");
    expect(all).toContain("Barraca de aferição · 28/11/2026");
    expect(all).toContain("1 foto ficou de fora");
    expect(all).toContain("Lanima · relatório do projeto de extensão");

    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe("Relatório · Hipertensão na comunidade");
  });

  it("numa equipe, “Só as minhas horas” diz de quem são", async () => {
    const bytes = await extensionReportPdf({ ...input, scope: { kind: "minhas", name: "Maria" } }, fonts);
    const all = (await texts(bytes)).join(" ");
    expect(all).toContain("Horas de extensão · Maria");
    expect(all).toContain("6h30 de 60h exigidas (11%)");
  });

  it("“Equipe toda”: o total de cada pessoa e cada registro com o nome", async () => {
    const bytes = await extensionReportPdf(
      {
        ...input,
        hours: [
          { worked_on: "2026-11-28", minutes: 210, activity: "Aferição de pressão", name: "Maria" },
          { worked_on: "2026-11-21", minutes: 180, activity: "Visita à UBS", name: "Bia" },
        ],
        scope: {
          kind: "equipe",
          people: [
            { name: "Maria", minutes: 210 },
            { name: "Bia", minutes: 180 },
          ],
        },
      },
      fonts,
    );
    const all = (await texts(bytes)).join(" ");
    expect(all).toContain("Horas da equipe");
    expect(all).toContain("6h30 registradas por 2 pessoas · 60h exigidas de cada uma");
    expect(all).toContain("Maria 3h30 (6%)");
    expect(all).toContain("Bia 3h (5%)");
    expect(all).toContain("Bia · Visita à UBS 3h");
    expect(all).toContain("Total 6h30");
  });

  it("sem as fontes do app (offline antes da primeira vez), sai com as fontes padrão", async () => {
    const bytes = await extensionReportPdf(
      { ...input, hours: [], done: [], open: 0, photos: [], missingPhotos: 0 },
      null,
    );
    const all = (await texts(bytes)).join(" ");
    expect(all).toContain("Nenhuma hora registrada.");
    expect(all).toContain("Nenhuma tarefa concluída ainda.");
    expect(all).toContain("Nenhuma foto na galeria.");
  });
});
