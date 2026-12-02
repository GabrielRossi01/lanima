import type { Database } from "@/lib/supabase/database.types";

/**
 * "Exportar meus dados" (section 7.11): what goes in the zip, in which folders, and how it is split
 * in parts. Pure: features/profile/export-data.ts fetches, makes the PDFs and zips.
 */

/** Above this a zip is split in parts: one of 250 MB (the most her space holds) can bring an iPad down. */
export const PART_LIMIT = 150 * 1024 * 1024;

export type ExportMode = "tudo" | "dados";

type TableName = keyof Database["public"]["Tables"];

/**
 * How her rows of a table are found: her own (`user_id`), her profile (`id`), or the projects and
 * groups she is in (their rows belong to everyone in them, she only reads them).
 */
export type ExportOwner = "user_id" | "id" | "my_projects" | "my_groups";

export interface ExportTable {
  table: TableName;
  /** dados/<file>.json */
  file: string;
  owner: ExportOwner;
  /** A column that orders the rows for reading them page by page. */
  order: string;
}

/**
 * Every table with something of hers. Out: what the app keeps for itself (AI usage and limits,
 * failed group codes), the text read out of her files (it comes back from the files) and other
 * people's rows of a group or project.
 */
export const EXPORT_TABLES: readonly ExportTable[] = [
  { table: "profiles", file: "perfil", owner: "id", order: "id" },
  { table: "subjects", file: "materias", owner: "user_id", order: "id" },
  { table: "subject_topics", file: "topicos", owner: "user_id", order: "id" },
  { table: "assessments", file: "avaliacoes", owner: "user_id", order: "id" },
  { table: "goals", file: "metas", owner: "user_id", order: "id" },
  { table: "focus_sessions", file: "sessoes-de-foco", owner: "user_id", order: "id" },
  { table: "files", file: "arquivos", owner: "user_id", order: "id" },
  { table: "documents", file: "documentos", owner: "user_id", order: "id" },
  { table: "summaries", file: "resumos", owner: "user_id", order: "id" },
  { table: "tests", file: "testes", owner: "user_id", order: "id" },
  { table: "questions", file: "questoes", owner: "user_id", order: "id" },
  { table: "test_attempts", file: "tentativas", owner: "user_id", order: "id" },
  { table: "attempt_answers", file: "respostas", owner: "user_id", order: "id" },
  { table: "notebooks", file: "cadernos", owner: "user_id", order: "id" },
  { table: "notebook_pages", file: "paginas-do-caderno", owner: "user_id", order: "id" },
  { table: "notebook_images", file: "imagens-do-caderno", owner: "user_id", order: "id" },
  { table: "extension_projects", file: "extensao-projetos", owner: "my_projects", order: "id" },
  { table: "extension_members", file: "extensao-participacao", owner: "user_id", order: "project_id" },
  { table: "extension_tasks", file: "extensao-tarefas", owner: "user_id", order: "id" },
  { table: "extension_task_assignees", file: "extensao-responsaveis", owner: "user_id", order: "task_id" },
  { table: "extension_hours", file: "extensao-horas", owner: "user_id", order: "id" },
  { table: "extension_events", file: "extensao-cronograma", owner: "user_id", order: "id" },
  { table: "extension_photos", file: "extensao-fotos", owner: "user_id", order: "id" },
  { table: "groups", file: "grupos", owner: "my_groups", order: "id" },
  { table: "group_members", file: "grupo-participacao", owner: "user_id", order: "group_id" },
  { table: "activity_events", file: "grupo-atividade", owner: "user_id", order: "id" },
];

/** What a zip entry is, for the step it belongs to and the part's description. */
export type EntryKind = "dados" | "caderno" | "arquivo" | "foto" | "perfil";

export interface ExportEntry {
  path: string;
  size: number;
  kind: EntryKind;
}

/**
 * The parts, in order: entries go into the current part while it stays under the limit. One bigger
 * than the limit (none is: files stop at 25 MB) gets a part of its own.
 */
export function planParts<T extends { size: number }>(entries: readonly T[], limit = PART_LIMIT): T[][] {
  const parts: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const entry of entries) {
    if (current.length > 0 && size + entry.size > limit) {
      parts.push(current);
      current = [];
      size = 0;
    }
    current.push(entry);
    size += entry.size;
  }
  if (current.length > 0) parts.push(current);
  return parts;
}

/** "lanima-dados-2026-12-01.zip", or "lanima-dados-2026-12-01-parte-1-de-2.zip". */
export function zipName(day: string, part: number, total: number): string {
  return total > 1 ? `lanima-dados-${day}-parte-${part}-de-${total}.zip` : `lanima-dados-${day}.zip`;
}

/** A folder or file name every system accepts; the fallback when nothing is left of it. */
export function safeName(name: string, fallback: string): string {
  const clean = name
    // Characters Windows refuses, and control characters.
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    // Windows drops a final dot or space.
    .replace(/[. ]+$/, "")
    .slice(0, 80)
    .trim();
  return clean || fallback;
}

/** The path, or "name (2).ext" when another entry has it already (ignoring case, as Windows does). */
export function uniquePath(path: string, taken: Set<string>): string {
  const slash = path.lastIndexOf("/");
  const folder = path.slice(0, slash + 1);
  const file = path.slice(slash + 1);
  const dot = file.lastIndexOf(".");
  const stem = dot > 0 ? file.slice(0, dot) : file;
  const extension = dot > 0 ? file.slice(dot) : "";
  let candidate = path;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${folder}${stem} (${n})${extension}`;
  taken.add(candidate.toLowerCase());
  return candidate;
}

const IMAGE_EXTENSIONS: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

/** The extension of a picture kept with this type. */
export function imageExtension(mimeType: string): string {
  return IMAGE_EXTENSIONS[mimeType] ?? "img";
}

/** "Dados, 3 cadernos e 41 arquivos": what a part holds. */
export function describePart(entries: readonly { kind: EntryKind }[]): string {
  const count = (kind: EntryKind) => entries.filter((e) => e.kind === kind).length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const pieces = [
    count("dados") > 0 ? "dados" : null,
    count("caderno") > 0 ? plural(count("caderno"), "caderno", "cadernos") : null,
    count("arquivo") > 0 ? plural(count("arquivo"), "arquivo", "arquivos") : null,
    count("foto") > 0 ? plural(count("foto"), "foto", "fotos") : null,
  ].filter((p): p is string => p !== null);
  if (pieces.length === 0) return "Sua foto de perfil";
  const text = pieces.length === 1 ? pieces[0] : `${pieces.slice(0, -1).join(", ")} e ${pieces.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A page of a notebook in PDF, without its pictures (strokes are vectors): a guess for the estimate. */
const PDF_BYTES_PER_PAGE = 50 * 1024;

export interface ExportSizes {
  /** The JSON of dados/. */
  data: number;
  files: readonly number[];
  photos: readonly number[];
  notebookPages: number;
  /** Pictures on notebook pages: they go into the PDFs. */
  notebookImages: number;
  avatar: number;
}

/** About how big the export is and in how many parts it goes. */
export function estimateExport(sizes: ExportSizes, mode: ExportMode): { bytes: number; parts: number } {
  if (mode === "dados") return { bytes: sizes.data, parts: 1 };
  const first = sizes.data + sizes.avatar + sizes.notebookPages * PDF_BYTES_PER_PAGE + sizes.notebookImages;
  const entries = [first, ...sizes.files, ...sizes.photos].map((size) => ({ size }));
  return { bytes: entries.reduce((sum, e) => sum + e.size, 0), parts: planParts(entries).length };
}

/** The LEIA-ME.txt in each part. */
export function readme(input: {
  day: string;
  part: number;
  total: number;
  mode: ExportMode;
  leftOut: readonly string[];
}): string {
  const [year, month, day] = input.day.split("-");
  const lines = [
    "Lanima · seus dados",
    `Exportado em ${day}/${month}/${year}.${input.total > 1 ? ` Parte ${input.part} de ${input.total}: cada parte abre sozinha.` : ""}`,
    "",
    "dados/       tudo o que você criou, em JSON (um arquivo por tipo: matérias, metas, foco, resumos, testes, cadernos, extensão, grupo)",
  ];
  if (input.mode === "tudo") {
    lines.push(
      "cadernos/    cada caderno em PDF (os traços estão em dados/paginas-do-caderno.json)",
      "arquivos/    os arquivos que você enviou, por matéria",
      "extensao/    documentos e fotos dos projetos de extensão",
      "perfil/      sua foto de perfil",
    );
  }
  lines.push("", "Do grupo e das equipes da extensão, vai só o que é seu.");
  if (input.leftOut.length > 0) {
    lines.push("", "Não foi possível incluir:", ...input.leftOut.map((name) => `- ${name}`));
  }
  return `${lines.join("\r\n")}\r\n`;
}
