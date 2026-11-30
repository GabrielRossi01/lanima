"use client";

import { FileDown, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { formatMinutes } from "@/lib/extension/model";

export type ReportScope = "minhas" | "equipe";

/**
 * "Relatório em PDF" in a team (approved drawing): whose hours go in. "Só as minhas horas" by
 * default (each student hands in her part); "Equipe toda" with each person's total.
 */
export function ReportSheet({
  open,
  onClose,
  mine,
  team,
  busy,
  onExport,
}: {
  open: boolean;
  onClose: () => void;
  /** Her minutes and the team's. */
  mine: number;
  team: number;
  busy: boolean;
  onExport: (scope: ReportScope, how: "baixar" | "compartilhar") => void;
}) {
  const [scope, setScope] = useState<ReportScope>("minhas");
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setScope("minhas");
  }
  const options: { value: ReportScope; title: string; text: string }[] = [
    {
      value: "minhas",
      title: `Só as minhas horas · ${formatMinutes(mine)}`,
      text: "Para entregar a sua parte: as horas que você registrou, com o total.",
    },
    {
      value: "equipe",
      title: `Equipe toda · ${formatMinutes(team)}`,
      text: "As horas de cada pessoa, com o nome, e o total da equipe.",
    },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Relatório em PDF"
      size="s"
      footer={
        <>
          <Button variant="secondary" icon={Share2} disabled={busy} onClick={() => onExport(scope, "compartilhar")}>
            Compartilhar
          </Button>
          <Button icon={FileDown} disabled={busy} onClick={() => onExport(scope, "baixar")}>
            {busy ? "Gerando…" : "Baixar PDF"}
          </Button>
        </>
      }
    >
      <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
        <legend className="mb-2.5 p-0 text-sm font-semibold text-fg">Horas no relatório</legend>
        {options.map((option) => {
          const on = option.value === scope;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg p-3.5",
                on ? "border-2 border-accent bg-subtle" : "m-px border border-line-strong",
              )}
            >
              <input
                type="radio"
                name="horas-relatorio"
                checked={on}
                onChange={() => setScope(option.value)}
                className="mt-0.5 size-5 shrink-0 accent-[var(--btn)]"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-fg">{option.title}</span>
                <span className="text-[13px] text-fg-2">{option.text}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="type-caption mt-4 mb-0 text-fg-2">
        As tarefas concluídas e as fotos da equipe entram nos dois. Funciona sem internet com as fotos já abertas neste
        aparelho.
      </p>
    </Sheet>
  );
}
