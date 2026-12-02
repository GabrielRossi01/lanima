import { beforeEach, describe, expect, it } from "vitest";
import { colorsFor, MARKER_COLORS, PEN_COLORS } from "@/lib/ink/strokes";
import { inkColor } from "@/lib/ink/render";
import { loadTools, pickColor, pickTool, useTools } from "@/features/notebook/editor/tool-store";

const KEY = "lanima:caderno:ferramentas";

function fresh(saved?: unknown) {
  localStorage.clear();
  if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
  useTools.setState({ loaded: false });
  loadTools();
}

describe("cores e ferramentas do caderno", () => {
  beforeEach(() => fresh());

  it("caneta e lápis têm 10 cores (com o preto), o marca-texto 5, sem repetir", () => {
    expect(PEN_COLORS).toHaveLength(10);
    expect(PEN_COLORS).toContain("preto");
    expect(MARKER_COLORS).toHaveLength(5);
    expect(PEN_COLORS.filter((c) => (MARKER_COLORS as readonly string[]).includes(c))).toEqual([]);
    expect(colorsFor("lapis")).toBe(PEN_COLORS);
  });

  it("escolher uma cor nunca troca a caneta pelo marca-texto, nem o contrário", () => {
    pickTool("caneta");
    pickColor("vermelho");
    expect(useTools.getState()).toMatchObject({ tool: "caneta", colors: { caneta: "vermelho" } });
    // A highlighter color isn't the pen's: nothing changes.
    pickColor("rosa");
    expect(useTools.getState()).toMatchObject({
      tool: "caneta",
      colors: { caneta: "vermelho", marca_texto: "amarelo" },
    });

    pickTool("marca_texto");
    pickColor("celeste");
    expect(useTools.getState()).toMatchObject({ tool: "marca_texto", colors: { marca_texto: "celeste" } });
    pickColor("grafite");
    expect(useTools.getState().tool).toBe("marca_texto");
  });

  it("selecionando ou apagando, uma cor volta para a última ferramenta de escrita", () => {
    pickTool("lapis");
    pickTool("selecionar");
    pickColor("roxo");
    expect(useTools.getState()).toMatchObject({ tool: "lapis", colors: { lapis: "roxo" } });
    pickTool("marca_texto");
    pickTool("borracha");
    pickColor("verde");
    expect(useTools.getState()).toMatchObject({ tool: "marca_texto", colors: { marca_texto: "verde" } });
  });

  it("uma escolha antiga é lida: o laço vira Selecionar, e a caneta pastel volta ao grafite", () => {
    fresh({ tool: "laco", penTool: "lapis", colors: { caneta: "amarelo", lapis: "azul", marca_texto: "rosa" } });
    expect(useTools.getState()).toMatchObject({
      tool: "selecionar",
      lastInk: "lapis",
      colors: { caneta: "grafite", lapis: "azul", marca_texto: "rosa" },
    });
  });

  it("cada cor tem tom no claro e no escuro (o grafite vira branco; o marca-texto escurece)", () => {
    for (const color of [...PEN_COLORS, ...MARKER_COLORS]) {
      expect(inkColor(color, "caneta", "light")).toMatch(/^#[0-9A-F]{6}$/);
      expect(inkColor(color, "caneta", "dark")).toMatch(/^#[0-9A-F]{6}$/);
      expect(inkColor(color, "marca_texto", "dark")).toMatch(/^#[0-9A-F]{6}$/);
    }
    expect(inkColor("grafite", "caneta", "dark")).toBe("#ECEEED");
    expect(inkColor("lilas", "marca_texto", "dark")).toBe("#54486E");
  });
});
