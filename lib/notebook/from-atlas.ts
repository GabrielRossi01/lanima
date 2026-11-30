import { LAYER_LABEL, type Structure } from "@/lib/atlas/model";
import { textBoxHeight } from "@/lib/ink/erase";
import type { TextElement } from "./model";

/**
 * "Salvar no caderno" of the Atlas 3D (section 7.6): one page with the structure's name, where it
 * comes from and its 3 facts, as text boxes at the top (the rest of the page is hers to write and
 * draw). Pure: the sheet creates the page.
 */

/** The notebook the Atlas saves to unless she picks another (created on first use). */
export const ATLAS_NOTEBOOK_TITLE = "Atlas 3D";

const X = 70;
const W = 860;
const TOP = 70;
const GAP = 14;

export function structureToPage(structure: Structure, newId: () => string): TextElement[] {
  const blocks = [
    { text: `Atlas 3D · ${LAYER_LABEL[structure.layer]}`, size: 18 },
    { text: structure.name, size: 34 },
    { text: structure.facts.map((fact) => `• ${fact}`).join("\n"), size: 21 },
  ];
  const out: TextElement[] = [];
  let y = TOP;
  for (const block of blocks) {
    const element: TextElement = { id: newId(), type: "texto", x: X, y, w: W, text: block.text, size: block.size };
    out.push(element);
    y = Math.round((y + textBoxHeight(element) + GAP) * 10) / 10;
  }
  return out;
}
