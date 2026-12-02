import { describe, expect, it } from "vitest";
import {
  describePart,
  estimateExport,
  EXPORT_TABLES,
  imageExtension,
  PART_LIMIT,
  planParts,
  readme,
  safeName,
  uniquePath,
  zipName,
} from "@/lib/export/plan";

const MB = 1024 * 1024;

describe("planParts", () => {
  it("keeps everything in one part up to the limit", () => {
    const parts = planParts([{ size: 50 * MB }, { size: 60 * MB }, { size: 40 * MB }]);
    expect(parts).toHaveLength(1);
  });

  it("starts a new part when the next entry would pass the limit, keeping the order", () => {
    const entries = [100, 40, 20, 90, 5].map((n, i) => ({ id: i, size: n * MB }));
    const parts = planParts(entries);
    expect(parts.map((p) => p.map((e) => e.id))).toEqual([
      [0, 1],
      [2, 3, 4],
    ]);
    for (const part of parts) expect(part.reduce((s, e) => s + e.size, 0)).toBeLessThanOrEqual(PART_LIMIT);
  });

  it("gives an entry bigger than the limit a part of its own", () => {
    const parts = planParts([{ size: 10 }, { size: 500 }, { size: 10 }], 100);
    expect(parts.map((p) => p.map((e) => e.size))).toEqual([[10], [500], [10]]);
  });

  it("has no parts when there is nothing", () => {
    expect(planParts([])).toEqual([]);
  });
});

describe("names", () => {
  it("names one zip by the day, and parts by their number", () => {
    expect(zipName("2026-12-01", 1, 1)).toBe("lanima-dados-2026-12-01.zip");
    expect(zipName("2026-12-01", 2, 3)).toBe("lanima-dados-2026-12-01-parte-2-de-3.zip");
  });

  it("makes names every system accepts", () => {
    expect(safeName('Bioquímica: P1 / "revisão"?', "x")).toBe("Bioquímica P1 revisão");
    expect(safeName("notas. ", "x")).toBe("notas");
    expect(safeName("a\u0007b", "x")).toBe("a b");
    expect(safeName(" / ", "Caderno")).toBe("Caderno");
    expect(safeName("x".repeat(200), "y")).toHaveLength(80);
  });

  it("numbers a repeated path, ignoring case", () => {
    const taken = new Set<string>();
    expect(uniquePath("arquivos/Anatomia/aula.pdf", taken)).toBe("arquivos/Anatomia/aula.pdf");
    expect(uniquePath("arquivos/Anatomia/Aula.pdf", taken)).toBe("arquivos/Anatomia/Aula (2).pdf");
    expect(uniquePath("arquivos/Anatomia/aula.pdf", taken)).toBe("arquivos/Anatomia/aula (3).pdf");
    expect(uniquePath("arquivos/Anatomia/LEIA", taken)).toBe("arquivos/Anatomia/LEIA");
    expect(uniquePath("arquivos/Anatomia/LEIA", taken)).toBe("arquivos/Anatomia/LEIA (2)");
  });

  it("gives pictures their extension", () => {
    expect(imageExtension("image/webp")).toBe("webp");
    expect(imageExtension("image/jpeg")).toBe("jpg");
    expect(imageExtension("image/heic")).toBe("img");
  });
});

describe("describePart", () => {
  it("says what a part holds", () => {
    const of = (...kinds: ("dados" | "caderno" | "arquivo" | "foto" | "perfil")[]) => kinds.map((kind) => ({ kind }));
    expect(describePart(of("dados", "dados", "caderno", "caderno", "caderno", "arquivo"))).toBe(
      "Dados, 3 cadernos e 1 arquivo",
    );
    expect(describePart(of("arquivo", "arquivo", "foto"))).toBe("2 arquivos e 1 foto");
    expect(describePart(of("foto"))).toBe("1 foto");
    expect(describePart(of("perfil"))).toBe("Sua foto de perfil");
  });
});

describe("estimateExport", () => {
  const sizes = {
    data: 2 * MB,
    files: [20 * MB, 25 * MB, 25 * MB, 25 * MB, 25 * MB, 25 * MB, 10 * MB],
    photos: [3 * MB, 3 * MB],
    notebookPages: 20,
    notebookImages: 4 * MB,
    avatar: 100 * 1024,
  };

  it("only counts the JSON for Só os dados", () => {
    expect(estimateExport(sizes, "dados")).toEqual({ bytes: 2 * MB, parts: 1 });
  });

  it("adds the files, photos and PDFs for Tudo, in parts of up to 150 MB", () => {
    const { bytes, parts } = estimateExport(sizes, "tudo");
    expect(bytes).toBe(2 * MB + 100 * 1024 + 20 * 50 * 1024 + 4 * MB + 155 * MB + 6 * MB);
    expect(parts).toBe(2);
  });
});

describe("what goes in", () => {
  it("names each table's file once", () => {
    const files = EXPORT_TABLES.map((t) => t.file);
    expect(new Set(files).size).toBe(files.length);
  });

  it("leaves out what the app keeps for itself", () => {
    const tables = EXPORT_TABLES.map((t) => t.table as string);
    for (const internal of ["ai_usage", "ai_limits", "group_join_failures", "document_chunks"]) {
      expect(tables).not.toContain(internal);
    }
  });

  it("reads only her rows, or the projects and groups she is in", () => {
    for (const table of EXPORT_TABLES) {
      if (table.table === "profiles") expect(table.owner).toBe("id");
      else if (table.table === "extension_projects") expect(table.owner).toBe("my_projects");
      else if (table.table === "groups") expect(table.owner).toBe("my_groups");
      else expect(table.owner).toBe("user_id");
    }
  });
});

describe("readme", () => {
  it("explains the folders and names what was left out", () => {
    const text = readme({ day: "2026-12-01", part: 1, total: 2, mode: "tudo", leftOut: ["aula.pdf"] });
    expect(text).toContain("Exportado em 01/12/2026. Parte 1 de 2");
    expect(text).toContain("cadernos/");
    expect(text).toContain("Não foi possível incluir:\r\n- aula.pdf");
  });

  it("only mentions dados/ for Só os dados", () => {
    const text = readme({ day: "2026-12-01", part: 1, total: 1, mode: "dados", leftOut: [] });
    expect(text).toContain("dados/");
    expect(text).not.toContain("arquivos/");
    expect(text).not.toContain("Parte");
  });
});
