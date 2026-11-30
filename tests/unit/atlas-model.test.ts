import { describe, expect, it } from "vitest";
import { BONE_PARTS, MUSCLE_PARTS } from "@/features/atlas/scene-parts";
import {
  atlasHref,
  LAYERS,
  preferredMode,
  searchStructures,
  STRUCTURES,
  structuresForSubject,
  structuresOf,
  subjectsFor,
  structureById,
} from "@/lib/atlas/model";

describe("conteúdo do Atlas (content/atlas/*.json)", () => {
  it("cada camada tem estruturas, cada uma com 3 fatos", () => {
    for (const layer of LAYERS) expect(structuresOf(layer).length).toBeGreaterThan(0);
    for (const s of STRUCTURES) expect(s.facts).toHaveLength(3);
  });

  it("nenhum id ou nome se repete", () => {
    expect(new Set(STRUCTURES.map((s) => s.id)).size).toBe(STRUCTURES.length);
    expect(new Set(STRUCTURES.map((s) => s.name)).size).toBe(STRUCTURES.length);
  });

  it("poucos rótulos fixos por camada, para não cobrir o modelo", () => {
    for (const layer of LAYERS) {
      const featured = structuresOf(layer).filter((s) => s.featured).length;
      expect(featured, layer).toBeGreaterThan(0);
      expect(featured, layer).toBeLessThanOrEqual(4);
    }
  });

  it("todo osso e músculo tem forma no modelo, e toda forma é de uma estrutura", () => {
    const shaped = (parts: readonly { id: string }[]) => new Set(parts.map((p) => p.id));
    expect(shaped(BONE_PARTS)).toEqual(new Set(structuresOf("ossos").map((s) => s.id)));
    expect(shaped(MUSCLE_PARTS)).toEqual(new Set(structuresOf("musculos").map((s) => s.id)));
  });
});

describe("busca e matérias", () => {
  it("acha pelo começo do nome, sem acento", () => {
    expect(searchStructures("femur").map((s) => s.id)).toEqual(["femur"]);
    expect(searchStructures("braq").map((s) => s.name)).toEqual(["Bíceps braquial", "Tríceps braquial"]);
    // Names that start with it come first.
    expect(searchStructures("tib").map((s) => s.name)).toEqual(["Tíbia", "Tibial anterior"]);
    expect(searchStructures("   ")).toEqual([]);
  });

  it("liga a estrutura às matérias pelo nome", () => {
    const subjects = [{ name: "Anatomia Humana I" }, { name: "Histologia e Embriologia" }, { name: "Bioquímica" }];
    expect(subjectsFor(structureById("femur")!, subjects).map((s) => s.name)).toEqual(["Anatomia Humana I"]);
    expect(subjectsFor(structureById("tecido-osseo")!, subjects).map((s) => s.name)).toEqual([
      "Anatomia Humana I",
      "Histologia e Embriologia",
    ]);
    expect(structuresForSubject("Bioquímica")).toEqual([]);
    expect(structuresForSubject("Neuroanatomia").map((s) => s.id)).toContain("axonio");
  });

  it("o link abre a camada certa", () => {
    expect(atlasHref(structureById("axonio")!)).toBe("/atlas?camada=celulas&estrutura=axonio");
  });
});

describe("3D ou 2D", () => {
  it("3D só com WebGL e num aparelho que aguenta", () => {
    expect(preferredMode({ webgl: true, deviceMemory: 4, cores: 8 })).toBe("3d");
    expect(preferredMode({ webgl: true })).toBe("3d");
    expect(preferredMode({ webgl: false, deviceMemory: 8 })).toBe("2d");
    expect(preferredMode({ webgl: true, deviceMemory: 1 })).toBe("2d");
    expect(preferredMode({ webgl: true, cores: 2 })).toBe("2d");
  });
});
