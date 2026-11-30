// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildContext } from "@/lib/ai/context";
import { generateQuestions, newLog } from "@/lib/ai/generate";
import { providersFromEnv } from "@/lib/ai/providers";
import { structureById } from "@/lib/atlas/model";
import {
  atlasDocument,
  atlasDocumentId,
  atlasIdOf,
  atlasSourceName,
  atlasStructures,
  atlasText,
  MAX_ATLAS_SOURCES,
} from "@/lib/atlas/source";
import { textBoxHeight } from "@/lib/ink/erase";
import { structureToPage } from "@/lib/notebook/from-atlas";
import { pageContentSchema } from "@/lib/notebook/model";
import { searchItems } from "@/lib/search/search";
import { newTestHref } from "@/lib/study/links";
import { isAtlasSource, pdfSourceOf, sourceLabel } from "@/lib/study/question-source";

// The Atlas 3D's actions (section 7.6): the structure as a source of questions, the notebook page
// and where questions say they came from.

const femur = structureById("femur")!;

describe("estrutura como fonte das questões", () => {
  it("o texto: o nome na primeira linha, depois um fato por linha", () => {
    expect(atlasText(femur).split("\n")).toEqual([
      "Fêmur (Atlas 3D · Ossos)",
      "Maior e mais longo osso do corpo.",
      "Articula com o quadril e com a tíbia.",
      "Faz parte do esqueleto apendicular.",
    ]);
    const doc = atlasDocument(femur);
    expect(doc).toMatchObject({ id: "atlas:femur", name: "Atlas 3D · Fêmur", excludedPages: [] });
    expect(doc.chunks).toHaveLength(1);
  });

  it("ids: só estruturas que existem, sem repetir, no máximo 10; nunca um uuid", () => {
    expect(atlasIdOf(atlasDocumentId("femur"))).toBe("femur");
    expect(atlasIdOf("atlas:nao-existe")).toBeNull();
    expect(atlasIdOf("11111111-1111-4111-8111-111111111111")).toBeNull();
    expect(atlasStructures(["femur", "x", "femur", "umero"]).map((s) => s.id)).toEqual(["femur", "umero"]);
    const many = ["cranio", "mandibula", "clavicula", "escapula", "esterno", "costelas"];
    expect(atlasStructures([...many, "umero", "radio", "ulna", "femur", "patela"])).toHaveLength(MAX_ATLAS_SOURCES);
    expect(atlasSourceName("axonio")).toBe("Atlas 3D · Axônio");
  });

  it("o provedor simulado escreve questões que citam a estrutura", async () => {
    const context = buildContext([atlasDocument(femur)]);
    const providers = providersFromEnv({ AI_PRIMARY_PROVIDER: "mock" });
    const { drafts } = await generateQuestions({
      context,
      counts: { facil: 3, medio: 3, dificil: 2 },
      types: ["multipla_escolha", "verdadeiro_falso", "caso_clinico"],
      topics: [{ title: "Fêmur" }],
      avoid: [],
      providers,
      log: newLog(providers),
    });
    expect(drafts).toHaveLength(8);
    for (const q of drafts) {
      expect(q.source.documentId).toBe("atlas:femur");
      expect(q.topic).toBe("Fêmur");
      expect(atlasText(femur)).toContain(q.source.excerpt);
    }
  });

  it("o link do criador de teste", () => {
    expect(newTestHref({ atlasIds: ["femur"], subjectId: "s1" })).toBe("/estudo/novo-teste?materia=s1&atlas=femur");
  });
});

describe("de onde veio a questão", () => {
  const fileName = (id: string) => (id === "d1" ? "Slides Aula 07" : null);

  it("uma página de arquivo, um arquivo excluído ou a estrutura do Atlas", () => {
    expect(sourceLabel({ documentId: "d1", page: 3, excerpt: "" }, fileName)).toBe("Slides Aula 07 · p. 3");
    expect(sourceLabel({ documentId: "d2", page: 4, excerpt: "" }, fileName)).toBe("Arquivo excluído · p. 4");
    expect(sourceLabel({ atlas: "femur", excerpt: "" }, fileName)).toBe("Atlas 3D · Fêmur");
    expect(isAtlasSource({ atlas: "femur", excerpt: "" })).toBe(true);
    expect(pdfSourceOf({ atlas: "femur", excerpt: "x" })).toEqual({ atlas: "femur" });
    expect(pdfSourceOf({ documentId: "d1", page: 3, excerpt: "x" })).toEqual({ documentId: "d1", page: 3 });
    expect(pdfSourceOf(null)).toBeNull();
  });
});

describe("Salvar no caderno", () => {
  it("uma página com a camada, o nome e os 3 fatos, um embaixo do outro", () => {
    let n = 0;
    const boxes = structureToPage(femur, () => `b${n++}`);
    expect(boxes.map((b) => b.text)).toEqual([
      "Atlas 3D · Ossos",
      "Fêmur",
      "• Maior e mais longo osso do corpo\n• Articula com o quadril e com a tíbia\n• Faz parte do esqueleto apendicular",
    ]);
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].y + textBoxHeight(boxes[i - 1]));
    // A valid page for the notebook (the same check as the editor's).
    expect(
      pageContentSchema.safeParse({ position: 0, background: "pontilhado", strokes: [], elements: boxes }).success,
    ).toBe(true);
  });
});

describe("busca do Início", () => {
  it("acha a estrutura pelo nome e pelos fatos", () => {
    const items = [
      {
        kind: "atlas" as const,
        id: "bainha",
        title: "Bainha de mielina",
        detail: "Atlas 3D · Células",
        body: "Os nós de Ranvier permitem a condução saltatória",
        href: "/atlas",
      },
    ];
    expect(searchItems(items, "ranvier").map((r) => r.id)).toEqual(["bainha"]);
    expect(searchItems(items, "mielina").map((r) => r.id)).toEqual(["bainha"]);
  });
});
