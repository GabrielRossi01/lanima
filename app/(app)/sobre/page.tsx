import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { FOCUS_THEMES } from "@/features/focus/themes/registry";
import { SOUND_CREDITS } from "@/lib/focus/sounds";

export const metadata: Metadata = { title: "Sobre e créditos" };

const credits = [
  { name: "Fraunces", detail: "Undercase Type, SIL Open Font License 1.1" },
  { name: "DM Sans", detail: "Colophon Foundry, SIL Open Font License 1.1" },
  { name: "Caveat", detail: "Impallari Type, SIL Open Font License 1.1" },
  { name: "Lucide", detail: "Ícones, licença ISC" },
];

/** A link inside a sentence: underlined, not told apart by color alone (WCAG 1.4.1). */
const TEXT_LINK = "underline underline-offset-2";

/** The attribution the models' licenses ask for (section 7.6), with the license itself. */
const ATLAS_CREDITS = [
  {
    name: "Z-Anatomy, The libre 3D atlas of anatomy",
    detail: "ossos e músculos, convertidos e simplificados para o app",
    license: { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" },
    url: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
    site: "site do Z-Anatomy",
  },
  {
    name: "BodyParts3D, The Database Center for Life Science",
    detail: "origem dos modelos do Z-Anatomy",
    license: { name: "CC BY-SA 2.1 Japan", url: "https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en" },
    url: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
    site: "site do BodyParts3D",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        title="Sobre e créditos"
        subtitle="Lanima · planner de estudos de Biomedicina. Uso pessoal, sem fins comerciais."
      />
      <Card className="max-w-xl">
        <CardHeader title="Modelos do Atlas 3D" />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {ATLAS_CREDITS.map((c) => (
            <li key={c.name} className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold wrap-break-word">{c.name}</span>
              <span className="type-caption text-fg-2 wrap-break-word">
                <a href={c.license.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
                  {c.license.name}
                </a>{" "}
                · {c.detail} ·{" "}
                <a href={c.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
                  {c.site}
                </a>
              </span>
            </li>
          ))}
        </ul>
        <p className="type-caption m-0 text-fg-2">
          Os modelos convertidos seguem a mesma licença CC BY-SA 4.0 e podem ser baixados pelo app (
          <a href="/atlas/LICENSE.txt" className={TEXT_LINK}>
            licença e créditos dos arquivos
          </a>
          ). Células e tecidos foram modelados para o Lanima.
        </p>
      </Card>
      <Card className="mt-5 max-w-xl">
        <CardHeader title="Créditos" />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {credits.map((c) => (
            <li key={c.name} className="flex flex-col">
              <span className="text-sm font-semibold">{c.name}</span>
              <span className="type-caption text-fg-2">{c.detail}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="mt-5 max-w-xl">
        <CardHeader title="Sons do modo foco" />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {SOUND_CREDITS.map((c) => (
            <li key={c.sound} className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold wrap-break-word">
                {FOCUS_THEMES[c.sound].label}: {c.title}
              </span>
              <span className="type-caption text-fg-2 wrap-break-word">
                {c.author} · {c.license} (domínio público) ·{" "}
                <a href={c.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>
                  página original
                </a>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
