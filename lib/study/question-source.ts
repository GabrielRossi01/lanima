import { atlasSourceName } from "@/lib/atlas/source";

/**
 * Where a saved question came from (questions.source): a page of one of her readings, or a
 * structure of the Atlas 3D ("Gerar questões sobre isto").
 */
export type DocumentSource = { documentId: string; page: number; excerpt: string };
export type AtlasSource = { atlas: string; excerpt: string };
export type StoredSource = DocumentSource | AtlasSource;

export function isAtlasSource(source: StoredSource): source is AtlasSource {
  return "atlas" in source && typeof source.atlas === "string";
}

/** "Aula 4 · p. 3", "Arquivo excluído · p. 3" or "Atlas 3D · Fêmur". */
export function sourceLabel(source: StoredSource, fileName: (documentId: string) => string | null): string {
  if (isAtlasSource(source)) return atlasSourceName(source.atlas);
  return `${fileName(source.documentId) ?? "Arquivo excluído"} · p. ${source.page}`;
}

/** What a PDF cites: a page of a reading, or a structure (see lib/study/pdf.ts). */
export type PdfSource = { documentId: string; page: number } | { atlas: string };

export function pdfSourceOf(source: StoredSource | null): PdfSource | null {
  if (!source) return null;
  return isAtlasSource(source) ? { atlas: source.atlas } : { documentId: source.documentId, page: source.page };
}
