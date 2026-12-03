import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Lang } from "./data";
import { DATA } from "./data";

/**
 * The PDF sent in Arquivos (scene 4a): 12 pages written for the video, no third-party content.
 * Real text, so the app's reader really reads it ("Lendo página 3 de 12…").
 */
export async function demoPdf(
  lang: Lang,
): Promise<{ name: string; buffer: Buffer }> {
  const { pdf } = DATA[lang];
  const doc = await PDFDocument.create();
  doc.setTitle(pdf.title);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  for (const [i, page] of pdf.pages.entries()) {
    const p = doc.addPage([595, 842]);
    p.drawText(pdf.title, {
      x: 56,
      y: 790,
      size: 11,
      font: regular,
      color: rgb(0.4, 0.43, 0.45),
    });
    p.drawText(page.heading, {
      x: 56,
      y: 740,
      size: 24,
      font: bold,
      color: rgb(0.12, 0.16, 0.2),
    });
    // A few lines per page, wrapped at about 80 characters.
    const words = page.body.split(" ");
    const lines: string[] = [];
    for (const w of words) {
      const last = lines.at(-1);
      if (last && (last + " " + w).length <= 80)
        lines[lines.length - 1] = `${last} ${w}`;
      else lines.push(w);
    }
    lines.forEach((l, li) =>
      p.drawText(l, { x: 56, y: 700 - li * 20, size: 13, font: regular }),
    );
    p.drawText(String(i + 1), {
      x: 290,
      y: 40,
      size: 10,
      font: regular,
      color: rgb(0.4, 0.43, 0.45),
    });
  }
  return { name: pdf.file, buffer: Buffer.from(await doc.save()) };
}
