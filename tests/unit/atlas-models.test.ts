// @vitest-environment node
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { structuresOf } from "@/lib/atlas/model";
import { CONTEXT_NODE, labelPoint, modelUrl, parseNodeName, type BodyLayer } from "@/features/atlas/model-nodes";

// The converted Z-Anatomy models (public/atlas, made by scripts/atlas): small enough for the tablet,
// one node per structure, compressed as the app reads them, with the attribution their license asks.

const root = join(__dirname, "..", "..");
const LAYERS: BodyLayer[] = ["ossos", "musculos"];
const MAX_BYTES = 8 * 1024 * 1024;

/** The JSON chunk of a .glb (header: magic, version, length; then the chunk length and type). */
function gltfJson(file: string) {
  const data = readFileSync(file);
  expect(data.toString("ascii", 0, 4)).toBe("glTF");
  const length = data.readUInt32LE(12);
  expect(data.toString("ascii", 16, 20)).toBe("JSON");
  return JSON.parse(data.toString("utf-8", 20, 20 + length)) as {
    asset: { copyright?: string };
    extensionsRequired?: string[];
    nodes: { name?: string; mesh?: number }[];
  };
}

describe.each(LAYERS)("modelo %s", (layer) => {
  const file = join(root, "public", "atlas", `${layer}.glb`);
  const json = gltfJson(file);
  const names = json.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name ?? "");

  it(`até 8 MB (${(statSync(file).size / 1024).toFixed(0)} KB)`, () => {
    expect(statSync(file).size).toBeLessThanOrEqual(MAX_BYTES);
  });

  it("um nó para cada estrutura da camada, e nada que o Atlas não conheça", () => {
    const ids = new Set(names.map((n) => parseNodeName(n).id));
    for (const s of structuresOf(layer)) expect(ids, s.id).toContain(s.id);
    const known = new Set([...structuresOf(layer).map((s) => s.id), CONTEXT_NODE]);
    for (const id of ids) expect(known, id).toContain(id);
  });

  it("comprimido como o app lê (Meshopt e posições quantizadas) e com a atribuição", () => {
    expect(json.extensionsRequired).toEqual(
      expect.arrayContaining(["EXT_meshopt_compression", "KHR_mesh_quantization"]),
    );
    expect(json.asset.copyright).toContain("Z-Anatomy");
    expect(json.asset.copyright).toContain("CC BY-SA 4.0");
    expect(json.asset.copyright).toContain("BodyParts3D");
  });

  it("o endereço tem versão (o service worker guarda cada versão à parte)", () => {
    expect(modelUrl(layer)).toMatch(new RegExp(`^/atlas/${layer}\\.glb\\?v=\\d+$`));
  });
});

describe("nós e rótulos", () => {
  it("o nome do nó dá a estrutura e o lado", () => {
    expect(parseNodeName("femur@l")).toEqual({ id: "femur", side: "l" });
    expect(parseNodeName("osso-do-quadril@r")).toEqual({ id: "osso-do-quadril", side: "r" });
    expect(parseNodeName("cranio")).toEqual({ id: "cranio", side: null });
  });

  it("o ponto do rótulo: na cópia da direita do corpo (esquerda da tela), na frente da superfície", () => {
    const box = (x0: number, x1: number) => ({ min: [x0, 0.4, -0.06] as const, max: [x1, 0.9, 0.02] as const });
    const [x, y, z] = labelPoint([
      { side: "l", box: box(0.03, 0.15) },
      { side: "r", box: box(-0.15, -0.03) },
    ])!;
    expect(x).toBeCloseTo(-0.09);
    expect(y).toBeCloseTo(0.65);
    expect(z).toBeCloseTo(0.04);
    // A single piece in the middle (the skull): a little left of center.
    expect(labelPoint([{ side: null, box: box(-0.07, 0.07) }])![0]).toBeCloseTo(-0.06);
    expect(labelPoint([])).toBeNull();
  });

  it("o mapeamento da conversão cobre exatamente as estruturas do Atlas", () => {
    const mapping = JSON.parse(readFileSync(join(root, "scripts", "atlas", "structures.json"), "utf-8")) as {
      layers: Record<BodyLayer, { structures: Record<string, unknown> }>;
    };
    for (const layer of LAYERS) {
      expect(Object.keys(mapping.layers[layer].structures).sort()).toEqual(
        structuresOf(layer)
          .map((s) => s.id)
          .sort(),
      );
    }
  });
});
