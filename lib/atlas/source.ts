import type { SourceDocument } from "@/lib/ai/context";
import { LAYER_LABEL, structureById, type Structure } from "./model";

/**
 * A structure of the Atlas as a source of questions (section 7.6: "Gerar questões sobre isto" opens
 * the test creator "com os fatos da estrutura como fonte"). For the AI it is one more reading, with
 * one page: its name, then its facts. Its id in the request is "atlas:<structure>", never a uuid, so
 * it can't be mistaken for a file; the question keeps `{ atlas, excerpt }` as its source.
 */

const PREFIX = "atlas:";
/** How many structures one request may take. */
export const MAX_ATLAS_SOURCES = 10;

export const atlasDocumentId = (structureId: string) => `${PREFIX}${structureId}`;

/** The structure behind an "atlas:<id>" reading, or null for anything else. */
export function atlasIdOf(documentId: string): string | null {
  if (!documentId.startsWith(PREFIX)) return null;
  const id = documentId.slice(PREFIX.length);
  return structureById(id) ? id : null;
}

/** "Atlas 3D · Fêmur": how a question cites it. */
export function atlasSourceName(structureId: string): string {
  return `Atlas 3D · ${structureById(structureId)?.name ?? "estrutura"}`;
}

/** The text the AI reads: the name on the first line (a title), then one fact per line. */
export function atlasText(structure: Structure): string {
  return [
    `${structure.name} (Atlas 3D · ${LAYER_LABEL[structure.layer]})`,
    ...structure.facts.map((fact) => `${fact.replace(/[.\s]+$/, "")}.`),
  ].join("\n");
}

/** The known structures among the ids, once each, in order. */
export function atlasStructures(ids: readonly string[]): Structure[] {
  return [...new Set(ids)]
    .map((id) => structureById(id))
    .filter((s): s is Structure => Boolean(s))
    .slice(0, MAX_ATLAS_SOURCES);
}

export function atlasDocument(structure: Structure): SourceDocument {
  return {
    id: atlasDocumentId(structure.id),
    name: atlasSourceName(structure.id),
    excludedPages: [],
    chunks: [{ page: 1, position: 0, text: atlasText(structure) }],
  };
}
