"use client";

import { forPdf, shareNotebookPdf, type NotebookPdf } from "@/features/notebook/export-notebook";
import { downloadFile, loadFonts, longDate } from "@/features/study/export-pdf";
import { readLocal } from "@/lib/db/local";
import type { HoursRow, ProjectRow, TaskRow } from "@/lib/extension/model";
import type { ReportImage, ReportInput } from "@/lib/extension/report";
import { pdfFileName } from "@/lib/study/file-name";
import { getSupabase } from "@/lib/supabase/client";
import type { GalleryPhoto } from "./gallery-tab";
import { keepPhoto, PHOTOS_BUCKET } from "./outbox";

/** A gallery photo's file: queued here, kept here once seen, or downloaded now (and kept). */
async function photoBlob(userId: string, photo: GalleryPhoto): Promise<Blob | null> {
  if (photo.blob) return photo.blob;
  const local = await readLocal((db) => db.extensionPhotos.get([userId, photo.id]));
  if (local?.blob instanceof Blob) return local.blob;
  if (!navigator.onLine) return null;
  const { data, error } = await getSupabase().storage.from(PHOTOS_BUCKET).download(photo.storage_path);
  if (error || !data) return null;
  await keepPhoto(userId, photo.id, photo.project_id, data);
  return data;
}

/**
 * "Exportar relatório em PDF" (section 7.8): hours, tasks done and photos, made on the device. It
 * works offline for what is on the device (the photos never opened here are left out, and said so).
 */
export async function makeReportPdf(input: {
  userId: string;
  project: ProjectRow;
  tasks: readonly TaskRow[];
  hours: readonly (Pick<HoursRow, "worked_on" | "minutes" | "activity"> & { name?: string })[];
  /** In a team: hers only, or the whole team's (see ReportInput). */
  scope?: ReportInput["scope"];
  photos: readonly GalleryPhoto[];
}): Promise<NotebookPdf> {
  const images: { caption: string | null; taken_at: string; image: ReportImage }[] = [];
  let missingPhotos = 0;
  for (const photo of input.photos) {
    const blob = await photoBlob(input.userId, photo);
    const image = blob && (await forPdf(blob));
    if (image) images.push({ caption: photo.caption, taken_at: photo.taken_at, image });
    else missingPhotos += 1;
  }
  const [{ extensionReportPdf }, fonts] = await Promise.all([import("@/lib/extension/report"), loadFonts()]);
  const bytes = await extensionReportPdf(
    {
      project: input.project,
      generatedOn: longDate(new Date()),
      hours: input.hours,
      scope: input.scope,
      done: input.tasks.filter((t) => t.status === "feito"),
      open: input.tasks.filter((t) => t.status !== "feito").length,
      photos: images,
      missingPhotos,
    },
    fonts,
  );
  return { bytes, fileName: pdfFileName(`Relatório ${input.project.name}`) };
}

export function downloadReport(pdf: NotebookPdf) {
  downloadFile(pdf.bytes, pdf.fileName);
}

/** The system's share sheet with the PDF; where it can't take files, a download. */
export function shareReport(pdf: NotebookPdf, title: string) {
  return shareNotebookPdf(pdf, title);
}
