"use client";

import { ChevronRight, PersonStanding } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { atlasHref, LAYER_LABEL, LAYERS, structuresForSubject, type Layer } from "@/lib/atlas/model";
import { cn } from "@/lib/cn";

const DOT: Record<Layer, string> = {
  ossos: "bg-hl-yellow",
  musculos: "bg-hl-pink",
  celulas: "bg-hl-sky",
  tecidos: "bg-hl-lilac",
};

/**
 * The subject's "Atlas 3D" tab (the approved drawing): the structures studied in it, by layer, each
 * opening the Atlas on it. Which ones: by the subject's name ("Anatomia Humana" → anatomy).
 */
export function SubjectAtlasTab({ subjectName }: { subjectName: string }) {
  const structures = structuresForSubject(subjectName);
  if (structures.length === 0) {
    return (
      <EmptyState
        icon={PersonStanding}
        title="Nenhuma estrutura do Atlas nesta matéria"
        description="O Atlas 3D tem ossos, músculos, o neurônio e os tecidos: ele liga as estruturas a Anatomia, Fisiologia, Histologia, Biologia Celular e Neurociências pelo nome da matéria."
        action={
          <ButtonLink href="/atlas" icon={PersonStanding}>
            Abrir o Atlas 3D
          </ButtonLink>
        }
      />
    );
  }
  const groups = LAYERS.map((layer) => ({ layer, items: structures.filter((s) => s.layer === layer) })).filter(
    (g) => g.items.length > 0,
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body m-0 text-fg-2">Estruturas do Atlas ligadas a {subjectName}. Toque para abrir no 3D.</p>
        <ButtonLink href="/atlas" icon={PersonStanding}>
          Abrir o Atlas 3D
        </ButtonLink>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {groups.map(({ layer, items }) => (
          <Card key={layer} padding="compact" className="flex flex-col gap-2.5">
            <h2 className="m-0 text-base font-semibold">
              {LAYER_LABEL[layer]}{" "}
              <span className="font-normal text-fg-2">
                · {items.length} {items.length === 1 ? "estrutura" : "estruturas"}
              </span>
            </h2>
            <ul aria-label={`Atlas: ${LAYER_LABEL[layer]}`} className="m-0 flex list-none flex-col p-0">
              {items.map((s) => (
                <li key={s.id}>
                  <Link
                    href={atlasHref(s)}
                    className="flex min-h-13 items-center gap-3 rounded-md px-2 py-1.5 text-fg hover:bg-surface-alt"
                  >
                    <span aria-hidden className={cn("size-3 shrink-0 rounded-full", DOT[layer])} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-[15px] font-semibold">{s.name}</span>
                      <span className="truncate text-[13px] text-fg-2">{s.facts[0]}</span>
                    </span>
                    <ChevronRight aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-fg-2" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
