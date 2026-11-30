// Compresses the Atlas models exported by export_blend.py into public/atlas (see README.md here):
// weld, quantize and Meshopt (EXT_meshopt_compression), read in the app by three's MeshoptDecoder.
//
//   node scripts/atlas/optimize.mjs <export dir>
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const source = process.argv[2];
if (!source) throw new Error("usage: node scripts/atlas/optimize.mjs <export dir>");
const target = join(import.meta.dirname, "..", "..", "public", "atlas");
mkdirSync(target, { recursive: true });

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

for (const layer of ["ossos", "musculos"]) {
  const doc = await io.read(join(source, `${layer}.glb`));
  doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === "KHR_mesh_quantization")).setRequired(true);
  await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  doc.getRoot().getAsset().generator = "Lanima scripts/atlas (Z-Anatomy, CC BY-SA 4.0)";
  doc.getRoot().getAsset().copyright =
    "Z-Anatomy, The libre 3D atlas of anatomy, CC BY-SA 4.0; BodyParts3D, The Database Center for Life Science, CC BY-SA 2.1 Japan";
  const out = join(target, `${layer}.glb`);
  await io.write(out, doc);
  console.log(`[atlas] ${layer}: ${(statSync(out).size / 1024).toFixed(0)} KB -> ${out}`);
}
