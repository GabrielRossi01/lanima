import type { PDFImage } from "pdf-lib";
import { formatDate, type IsoDate } from "@/lib/dates/calendar";
import {
  PDF_COLORS as C,
  PDF_WIDTH as WIDTH,
  pdfHeader,
  startPdf,
  PdfWriter,
  type PdfFontFiles,
  type PdfLine,
} from "@/lib/study/pdf";
import { formatMinutes, localParts } from "./model";

/**
 * The extension project's report (section 7.8): the hours (a table with the total), the tasks done
 * and the photos with their captions, made on the device with pdf-lib like the other PDFs.
 */

export interface ReportImage {
  bytes: Uint8Array;
  kind: "png" | "jpg";
}

export interface ReportInput {
  project: { name: string; advisor: string | null; due_date: string | null; required_hours: number };
  /** "28 de novembro de 2026". */
  generatedOn: string;
  /** In a team's report, each with who did it (`name`). */
  hours: readonly { worked_on: string; minutes: number; activity: string; name?: string }[];
  /**
   * In a team: whose hours these are. Hers, to hand in her part ("Só as minhas horas"); or the whole
   * team's, each person with her total. Without it, a one-person project's report as always.
   */
  scope?: { kind: "minhas"; name: string } | { kind: "equipe"; people: readonly { name: string; minutes: number }[] };
  done: readonly { title: string; label: string | null; done_at: string | null }[];
  /** Cards still in "A fazer" or "Fazendo". */
  open: number;
  photos: readonly { caption: string | null; taken_at: string; image: ReportImage }[];
  /** Photos that couldn't go in (offline, never seen on this device). */
  missingPhotos: number;
}

const FOOTER = "Lanima · relatório do projeto de extensão";
const DATE_COLUMN = 76;
const HOURS_COLUMN = 60;

function section(w: PdfWriter, title: string) {
  w.gap(10);
  w.keep(60);
  w.text([{ text: title, font: "serif", size: 15 }], { lineHeight: 22 });
  w.gap(2);
}

/** A row of the hours table: date, what was done (wrapped), duration on the right. */
function hoursRow(w: PdfWriter, date: string, activity: string, duration: string, bold = false): PdfLine[] {
  const font = bold ? "bold" : "sans";
  const lines = w.wrap([{ text: activity, font, size: 9.5 }], {
    width: WIDTH - DATE_COLUMN - HOURS_COLUMN,
    lineHeight: 15,
  });
  for (const line of lines) for (const run of line.runs) run.x += DATE_COLUMN;
  lines[0].runs.unshift({ text: w.clean(date, font), font, size: 9.5, color: bold ? C.ink : C.muted, x: 0 });
  const text = w.clean(duration, font);
  lines[0].runs.push({ text, font, size: 9.5, x: WIDTH - w.width(text, font, 9.5) });
  return lines;
}

export async function extensionReportPdf(input: ReportInput, files: PdfFontFiles | null): Promise<Uint8Array> {
  const { project } = input;
  const { doc, fonts } = await startPdf(files, `Relatório · ${project.name}`);
  const w = new PdfWriter(doc, fonts, () => "");
  const meta = [
    project.advisor && `Orientação: ${project.advisor}`,
    project.due_date && `Entrega final: ${formatDate(project.due_date as IsoDate)}`,
    `Gerado em ${input.generatedOn}`,
  ]
    .filter(Boolean)
    .join(" · ");
  pdfHeader(w, project.name, meta);

  // Hours.
  const { scope } = input;
  const total = input.hours.reduce((sum, h) => sum + h.minutes, 0);
  const percentOf = (minutes: number) => Math.min(100, Math.round((minutes / (project.required_hours * 60)) * 100));
  if (scope?.kind === "equipe") {
    // Each person owes her own hours: everyone's total, then the registrations with their names.
    section(w, "Horas da equipe");
    w.text(
      [
        { text: `${formatMinutes(total)} `, font: "bold", size: 11 },
        {
          text: `registradas por ${scope.people.length} ${scope.people.length === 1 ? "pessoa" : "pessoas"} · ${project.required_hours}h exigidas de cada uma`,
          font: "sans",
          size: 11,
          color: C.muted,
        },
      ],
      { lineHeight: 18 },
    );
    w.gap(4);
    for (const person of scope.people) {
      w.lines(hoursRow(w, "", person.name, `${formatMinutes(person.minutes)} (${percentOf(person.minutes)}%)`));
      w.gap(2);
    }
    w.gap(6);
  } else {
    section(w, scope?.kind === "minhas" ? `Horas de extensão · ${scope.name}` : "Horas de extensão");
    w.text(
      [
        { text: `${formatMinutes(total)} `, font: "bold", size: 11 },
        {
          text: `de ${project.required_hours}h exigidas (${percentOf(total)}%)`,
          font: "sans",
          size: 11,
          color: C.muted,
        },
      ],
      { lineHeight: 18 },
    );
    w.gap(4);
  }
  if (input.hours.length === 0) {
    w.text([{ text: "Nenhuma hora registrada.", font: "sans", size: 9.5, color: C.muted }], { lineHeight: 15 });
  } else {
    w.lines(hoursRow(w, "Data", "Atividade", "Duração", true));
    w.rule();
    const sorted = [...input.hours].sort((a, b) => a.worked_on.localeCompare(b.worked_on));
    for (const h of sorted) {
      const what = scope?.kind === "equipe" && h.name ? `${h.name} · ${h.activity}` : h.activity;
      w.lines(hoursRow(w, formatDate(h.worked_on as IsoDate), what, formatMinutes(h.minutes)));
      w.gap(3);
    }
    w.rule();
    w.lines(hoursRow(w, "Total", "", formatMinutes(total), true));
  }

  // Tasks done.
  section(w, "Tarefas concluídas");
  if (input.done.length === 0) {
    w.text([{ text: "Nenhuma tarefa concluída ainda.", font: "sans", size: 9.5, color: C.muted }], { lineHeight: 15 });
  } else {
    const sorted = [...input.done].sort((a, b) => (a.done_at ?? "").localeCompare(b.done_at ?? ""));
    for (const task of sorted) {
      const detail = [task.label, task.done_at && `concluída em ${formatDate(localParts(task.done_at).day)}`]
        .filter(Boolean)
        .join(" · ");
      w.text(
        [
          { text: `•  ${task.title}`, font: "sans", size: 10 },
          ...(detail ? [{ text: `  ·  ${detail}`, font: "sans" as const, size: 9, color: C.muted }] : []),
        ],
        { lineHeight: 16 },
      );
    }
  }
  if (input.open > 0) {
    w.gap(4);
    w.text(
      [
        {
          text: input.open === 1 ? "1 tarefa ainda em andamento." : `${input.open} tarefas ainda em andamento.`,
          font: "sans",
          size: 9.5,
          color: C.muted,
        },
      ],
      { lineHeight: 15 },
    );
  }

  // Photos, two per row.
  section(w, "Fotos");
  if (input.photos.length === 0) {
    w.text([{ text: "Nenhuma foto na galeria.", font: "sans", size: 9.5, color: C.muted }], { lineHeight: 15 });
  } else {
    const embedded: { image: PDFImage; caption: string }[] = [];
    const sorted = [...input.photos].sort((a, b) => a.taken_at.localeCompare(b.taken_at));
    for (const photo of sorted) {
      const image =
        photo.image.kind === "png" ? await doc.embedPng(photo.image.bytes) : await doc.embedJpg(photo.image.bytes);
      const date = formatDate(localParts(photo.taken_at).day);
      embedded.push({ image, caption: photo.caption ? `${photo.caption} · ${date}` : date });
    }
    for (let i = 0; i < embedded.length; i += 2) {
      w.pictures(embedded.slice(i, i + 2), 2, 170);
      w.gap(6);
    }
  }
  if (input.missingPhotos > 0) {
    w.gap(4);
    w.text(
      [
        {
          text:
            input.missingPhotos === 1
              ? "1 foto ficou de fora: ela nunca foi aberta neste aparelho e não havia internet."
              : `${input.missingPhotos} fotos ficaram de fora: nunca foram abertas neste aparelho e não havia internet.`,
          font: "sans",
          size: 9,
          color: C.muted,
        },
      ],
      { lineHeight: 14 },
    );
  }

  w.finish(FOOTER);
  return doc.save();
}
