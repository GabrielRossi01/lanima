import { z } from "zod";
import celulas from "@/content/atlas/celulas.json";
import musculos from "@/content/atlas/musculos.json";
import ossos from "@/content/atlas/ossos.json";
import tecidos from "@/content/atlas/tecidos.json";
import { normalizeText } from "@/lib/search/search";

/**
 * Atlas 3D (section 7.6): the structures of each layer, with their name, 3 short facts and the
 * subjects they belong to. The text lives in content/atlas/*.json so it can be reviewed without
 * touching code; this file checks it (a test fails on a mistake there, not the screen).
 */

export const LAYERS = ["ossos", "musculos", "celulas", "tecidos"] as const;
export type Layer = (typeof LAYERS)[number];
export const LAYER_LABEL: Record<Layer, string> = {
  ossos: "Ossos",
  musculos: "Músculos",
  celulas: "Células",
  tecidos: "Tecidos",
};

/** Subjects a structure is studied in, and the words that find them among her subjects. */
export const DISCIPLINES = {
  anatomia: { label: "Anatomia", words: ["anatomia"] },
  fisiologia: { label: "Fisiologia", words: ["fisiologia"] },
  histologia: { label: "Histologia", words: ["histologia"] },
  "biologia-celular": { label: "Biologia Celular", words: ["biologia celular", "citologia", "biologia da celula"] },
  neurociencias: { label: "Neurociências", words: ["neuro"] },
} as const;
export type Discipline = keyof typeof DISCIPLINES;

const disciplineSchema = z.enum(Object.keys(DISCIPLINES) as [Discipline, ...Discipline[]]);

const structureSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nome: z.string().trim().min(1).max(60),
  // Exactly 3 short facts (the panel and the questions use them).
  fatos: z.tuple([z.string().min(1).max(90), z.string().min(1).max(90), z.string().min(1).max(90)]),
  disciplinas: z.array(disciplineSchema).min(1),
  /** Shown with a label on the model (a few per layer, so the screen isn't covered). */
  destaque: z.boolean().optional(),
  /** Where its point sits on the 2D illustration, in % of its width and height. */
  pin2d: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]),
});

const fileSchema = z.object({ camada: z.enum(LAYERS), estruturas: z.array(structureSchema).min(1) });

export interface Structure {
  id: string;
  name: string;
  layer: Layer;
  facts: readonly [string, string, string];
  disciplines: readonly Discipline[];
  featured: boolean;
  pin2d: readonly [number, number];
}

function load(raw: unknown): Structure[] {
  const file = fileSchema.parse(raw);
  return file.estruturas.map((s) => ({
    id: s.id,
    name: s.nome,
    layer: file.camada,
    facts: s.fatos,
    disciplines: s.disciplinas,
    featured: s.destaque ?? false,
    pin2d: s.pin2d,
  }));
}

export const STRUCTURES: readonly Structure[] = [ossos, musculos, celulas, tecidos].flatMap(load);
const BY_ID = new Map(STRUCTURES.map((s) => [s.id, s]));

export function structureById(id: string | null | undefined): Structure | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function structuresOf(layer: Layer): Structure[] {
  return STRUCTURES.filter((s) => s.layer === layer);
}

export function isLayer(value: string | null | undefined): value is Layer {
  return (LAYERS as readonly string[]).includes(value ?? "");
}

/** "fem" → Fêmur; every word must match the name (accents ignored), names that start with it first. */
export function searchStructures(query: string, limit = 8): Structure[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const first = words.join(" ");
  return STRUCTURES.map((s) => ({ s, name: normalizeText(s.name) }))
    .filter(({ name }) => words.every((w) => name.includes(w)))
    .sort(
      (a, b) => Number(!a.name.startsWith(first)) - Number(!b.name.startsWith(first)) || a.name.localeCompare(b.name),
    )
    .slice(0, limit)
    .map(({ s }) => s);
}

/** Her subjects where this structure is studied (by their names: "Anatomia Humana I" → anatomia). */
export function subjectsFor<T extends { name: string }>(structure: Structure, subjects: readonly T[]): T[] {
  return subjects.filter((subject) => {
    const name = normalizeText(subject.name);
    return structure.disciplines.some((d) => DISCIPLINES[d].words.some((w) => name.includes(w)));
  });
}

/** The structures studied in one of her subjects (the subject page's Atlas tab). */
export function structuresForSubject(subjectName: string): Structure[] {
  const name = normalizeText(subjectName);
  return STRUCTURES.filter((s) => s.disciplines.some((d) => DISCIPLINES[d].words.some((w) => name.includes(w))));
}

/** The link that opens the Atlas on a structure (search, the subject's tab). */
export function atlasHref(structure: Pick<Structure, "id" | "layer">): string {
  return `/atlas?${new URLSearchParams({ camada: structure.layer, estrutura: structure.id })}`;
}

export type AtlasMode = "3d" | "2d";

/**
 * 3D only where it will run: WebGL present, and not a weak device (very little memory or 2 cores
 * or fewer). Elsewhere the 2D illustrations, with the same points.
 */
export function preferredMode(env: { webgl: boolean; deviceMemory?: number; cores?: number }): AtlasMode {
  if (!env.webgl) return "2d";
  if (env.deviceMemory !== undefined && env.deviceMemory < 2) return "2d";
  if (env.cores !== undefined && env.cores <= 2) return "2d";
  return "3d";
}
