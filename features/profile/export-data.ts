"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTOS_BUCKET } from "@/features/extension/outbox";
import { BUCKET as FILES_BUCKET } from "@/features/files/queries";
import { makeNotebookPdf } from "@/features/notebook/export-notebook";
import {
  describePart,
  EXPORT_TABLES,
  imageExtension,
  planParts,
  readme,
  safeName,
  uniquePath,
  zipName,
  type EntryKind,
  type ExportMode,
  type ExportSizes,
  type ExportTable,
} from "@/lib/export/plan";
import { listNotebooks, listPages, syncNotebooks } from "@/lib/notebook/sync";
import { isIOSDevice } from "@/lib/pwa/platform";
import { getSupabase } from "@/lib/supabase/client";

/**
 * "Exportar meus dados" on the device (section 7.11): reads her rows and files, makes each notebook's
 * PDF and zips it all, in parts of up to 150 MB. Loaded only when the sheet opens (JSZip, pdf-lib).
 */

const AVATARS_BUCKET = "avatars";
/** PostgREST hands out at most this many rows per request (supabase/config.toml, max_rows). */
const PAGE = 1000;
/** Her photo of profile is small (1 MB at most); its real size is only known when it comes. */
const AVATAR_GUESS = 100 * 1024;

type Row = Record<string, unknown>;

export interface CollectedData {
  /** The rows of each table, by its file in dados/. */
  tables: Record<string, Row[]>;
  sizes: ExportSizes;
}

/** All her rows of a table, page by page. */
async function readAll(table: ExportTable, userId: string, ids: readonly string[] | null): Promise<Row[]> {
  // Table names come from a list: the generated types can't follow a name in a variable.
  const db = getSupabase() as unknown as SupabaseClient;
  if (ids?.length === 0) return [];
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const select = db
      .from(table.table)
      .select("*")
      .order(table.order)
      .range(from, from + PAGE - 1);
    const query =
      table.owner === "user_id"
        ? select.eq("user_id", userId)
        : table.owner === "id"
          ? select.eq("id", userId)
          : select.in("id", ids ?? []);
    const { data, error } = await query;
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (data.length < PAGE) return rows;
  }
}

const bytesOf = (text: string) => new TextEncoder().encode(text).length;
const json = (rows: readonly Row[]) => `${JSON.stringify(rows, null, 2)}\n`;
const numberOf = (value: unknown) => (typeof value === "number" ? value : 0);
const stringOf = (value: unknown) => (typeof value === "string" ? value : "");

/** Reads everything of hers (the rows, not the files): what the sheet sizes and the zip holds. */
export async function collectData(userId: string): Promise<CollectedData> {
  const byFile = (file: string) => EXPORT_TABLES.find((t) => t.file === file)!;
  // The projects and groups she is in come first: their rows are read by those ids.
  const [projectMembers, groupMembers] = await Promise.all([
    readAll(byFile("extensao-participacao"), userId, null),
    readAll(byFile("grupo-participacao"), userId, null),
  ]);
  const idsFor = (table: ExportTable) =>
    table.owner === "my_projects"
      ? projectMembers.map((r) => stringOf(r.project_id))
      : table.owner === "my_groups"
        ? groupMembers.map((r) => stringOf(r.group_id))
        : null;
  const tables: Record<string, Row[]> = {};
  await Promise.all(
    EXPORT_TABLES.map(async (table) => {
      tables[table.file] =
        table.file === "extensao-participacao"
          ? projectMembers
          : table.file === "grupo-participacao"
            ? groupMembers
            : await readAll(table, userId, idsFor(table));
    }),
  );
  const profile = tables.perfil[0];
  return {
    tables,
    sizes: {
      data: Object.values(tables).reduce((sum, rows) => sum + bytesOf(json(rows)), 0),
      files: tables.arquivos.map((r) => numberOf(r.size_bytes)),
      photos: tables["extensao-fotos"].map((r) => numberOf(r.size_bytes)),
      notebookPages: tables["paginas-do-caderno"].length,
      notebookImages: tables["imagens-do-caderno"].reduce((sum, r) => sum + numberOf(r.size_bytes), 0),
      avatar: profile && stringOf(profile.avatar_path) ? AVATAR_GUESS : 0,
    },
  };
}

export type ExportStep = "dados" | "cadernos" | "arquivos" | "fotos";

export interface ExportProgress {
  /** The part being made, from 1; 0 while the data and the PDFs are being made. */
  part: number;
  parts: number;
  steps: Record<ExportStep, { done: number; total: number }>;
  current: ExportStep;
  doneBytes: number;
  totalBytes: number;
}

export interface ExportPart {
  name: string;
  blob: Blob;
  description: string;
}

export interface ExportResult {
  parts: ExportPart[];
  /** What could not be read (a file missing from the storage, a notebook that failed). */
  leftOut: string[];
}

interface Entry {
  path: string;
  size: number;
  kind: EntryKind;
  step: ExportStep;
  /** What it is, for "Não foi possível incluir". */
  label: string;
  load: () => Promise<Blob | Uint8Array | string>;
}

async function download(bucket: string, path: string): Promise<Blob> {
  const { data, error } = await getSupabase().storage.from(bucket).download(path);
  if (error) throw error;
  return data;
}

const dayOf = (value: unknown) => stringOf(value).slice(0, 10);

/** The entries of the zip: the JSON and PDFs already made, the files read when their part is zipped. */
async function entriesOf(
  userId: string,
  mode: ExportMode,
  data: CollectedData,
  onPdf: (done: number, total: number, size: number) => void,
  leftOut: string[],
  signal: AbortSignal,
): Promise<Entry[]> {
  const taken = new Set<string>();
  const entries: Entry[] = EXPORT_TABLES.map((table) => {
    const text = json(data.tables[table.file]);
    return {
      path: uniquePath(`dados/${table.file}.json`, taken),
      size: bytesOf(text),
      kind: "dados" as const,
      step: "dados" as const,
      label: `dados/${table.file}.json`,
      load: async () => text,
    };
  });
  if (mode === "dados") return entries;

  // Each notebook in PDF, made from this device's copy: brought up to date first.
  signal.throwIfAborted();
  await syncNotebooks(userId);
  const notebooks = await listNotebooks(userId);
  for (const [i, notebook] of notebooks.entries()) {
    signal.throwIfAborted();
    const pages = await listPages(userId, notebook.id);
    const title = safeName(notebook.title, "Caderno");
    try {
      if (pages.length === 0) throw new Error("caderno sem páginas");
      const pdf = await makeNotebookPdf(userId, { title: notebook.title, pageIds: pages.map((p) => p.id) });
      entries.push({
        path: uniquePath(`cadernos/${title}.pdf`, taken),
        size: pdf.bytes.length,
        kind: "caderno",
        step: "cadernos",
        label: `Caderno "${title}"`,
        load: async () => pdf.bytes,
      });
      onPdf(i + 1, notebooks.length, pdf.bytes.length);
    } catch {
      leftOut.push(`Caderno "${title}" em PDF (os traços estão em dados/paginas-do-caderno.json)`);
      onPdf(i + 1, notebooks.length, 0);
    }
  }

  const profile = data.tables.perfil[0];
  const avatarPath = profile ? stringOf(profile.avatar_path) : "";
  if (avatarPath) {
    const extension = /\.([a-z]{3,4})$/i.exec(avatarPath)?.[1] ?? "webp";
    entries.push({
      path: uniquePath(`perfil/foto.${extension}`, taken),
      size: AVATAR_GUESS,
      kind: "perfil",
      step: "dados",
      label: "Foto de perfil",
      load: () => download(AVATARS_BUCKET, avatarPath),
    });
  }

  const nameOf = (file: string, id: unknown) => stringOf(data.tables[file].find((r) => r.id === id)?.name) || null;
  for (const file of data.tables.arquivos) {
    const name = safeName(stringOf(file.name), "arquivo");
    const subject = nameOf("materias", file.subject_id);
    const project = nameOf("extensao-projetos", file.extension_project_id);
    const folder = subject
      ? `arquivos/${safeName(subject, "Matéria")}`
      : project
        ? `extensao/${safeName(project, "Projeto")}/documentos`
        : "arquivos/Sem matéria";
    const storagePath = stringOf(file.storage_path);
    entries.push({
      path: uniquePath(`${folder}/${name}`, taken),
      size: numberOf(file.size_bytes),
      kind: "arquivo",
      step: "arquivos",
      label: stringOf(file.name) || name,
      load: () => download(FILES_BUCKET, storagePath),
    });
  }

  for (const photo of data.tables["extensao-fotos"]) {
    const project = safeName(nameOf("extensao-projetos", photo.project_id) ?? "", "Projeto");
    const day = dayOf(photo.taken_at) || dayOf(photo.uploaded_at) || dayOf(photo.created_at);
    const file = `${day}-${stringOf(photo.id).slice(0, 8)}.${imageExtension(stringOf(photo.mime_type))}`;
    const storagePath = stringOf(photo.storage_path);
    entries.push({
      path: uniquePath(`extensao/${project}/fotos/${file}`, taken),
      size: numberOf(photo.size_bytes),
      kind: "foto",
      step: "fotos",
      label: `Foto da extensão de ${day}`,
      load: () => download(PHOTOS_BUCKET, storagePath),
    });
  }
  return entries;
}

/** Today on her clock, as 2026-12-01. */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Makes the zip (or its parts), telling how it goes. Stops with an AbortError when `signal` aborts. */
export async function buildExport(
  userId: string,
  mode: ExportMode,
  data: CollectedData,
  onProgress: (progress: ExportProgress) => void,
  signal: AbortSignal,
): Promise<ExportResult> {
  const { default: JSZip } = await import("jszip");
  const leftOut: string[] = [];
  const all = mode === "tudo";
  const progress: ExportProgress = {
    part: 0,
    parts: 0,
    current: all ? "cadernos" : "dados",
    steps: {
      // The JSON is made at once, from the rows already read.
      dados: { done: EXPORT_TABLES.length, total: EXPORT_TABLES.length },
      cadernos: { done: 0, total: all ? data.tables.cadernos.length : 0 },
      arquivos: { done: 0, total: all ? data.tables.arquivos.length : 0 },
      fotos: { done: 0, total: all ? data.tables["extensao-fotos"].length : 0 },
    },
    doneBytes: 0,
    totalBytes: 0,
  };
  const tell = () => onProgress({ ...progress, steps: { ...progress.steps } });
  tell();

  let pdfBytes = 0;
  const entries = await entriesOf(
    userId,
    mode,
    data,
    (done, total, size) => {
      progress.steps.cadernos = { done, total };
      pdfBytes += size;
      tell();
    },
    leftOut,
    signal,
  );
  progress.totalBytes = entries.reduce((sum, e) => sum + e.size, 0);
  progress.doneBytes = pdfBytes;
  // Her photo of profile counts with the data.
  const dataEntries = entries.filter((e) => e.step === "dados").length;
  progress.steps.dados = { done: dataEntries, total: dataEntries };

  const day = today();
  const planned = planParts(entries);
  progress.parts = planned.length;
  const parts: ExportPart[] = [];
  for (const [index, partEntries] of planned.entries()) {
    progress.part = index + 1;
    const zip = new JSZip();
    const missing = new Set<Entry>();
    for (const entry of partEntries) {
      signal.throwIfAborted();
      progress.current = entry.step;
      tell();
      try {
        const content = await entry.load();
        // Text compresses well; files and pictures are compressed already.
        zip.file(entry.path, content, { compression: typeof content === "string" ? "DEFLATE" : "STORE" });
      } catch (error) {
        if (signal.aborted) throw error;
        missing.add(entry);
      }
      if (entry.step === "arquivos" || entry.step === "fotos") progress.steps[entry.step].done += 1;
      if (entry.kind !== "caderno") progress.doneBytes += entry.size;
      tell();
    }
    const missingLabels = [...missing].map((e) => e.label);
    leftOut.push(...missingLabels);
    zip.file(
      "LEIA-ME.txt",
      // The first part also names the notebooks that didn't become PDFs.
      readme({ day, part: index + 1, total: planned.length, mode, leftOut: index === 0 ? leftOut : missingLabels }),
      { compression: "DEFLATE" },
    );
    signal.throwIfAborted();
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/zip" });
    parts.push({
      name: zipName(day, index + 1, planned.length),
      blob,
      description: describePart(partEntries.filter((e) => !missing.has(e))),
    });
  }
  progress.doneBytes = progress.totalBytes;
  tell();
  return { parts, leftOut };
}

/**
 * Hands a part to her: on iPhone and iPad through the share sheet ("Salvar em Arquivos"), where a
 * download from an installed app goes nowhere she can find; elsewhere as a download.
 */
export async function savePart(part: ExportPart): Promise<"salvo" | "cancelado"> {
  const ios = isIOSDevice({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints });
  const file = new File([part.blob], part.name, { type: "application/zip" });
  if (ios && typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "salvo";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelado";
    }
  }
  const url = URL.createObjectURL(part.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = part.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari reads the blob after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "salvo";
}
