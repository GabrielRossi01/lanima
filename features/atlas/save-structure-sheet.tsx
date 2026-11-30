"use client";

import { NotebookPen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { useNotebooks } from "@/features/notebook/queries";
import { normalizeWords } from "@/lib/ai/context";
import type { Structure } from "@/lib/atlas/model";
import { cn } from "@/lib/cn";
import { pagesLabel } from "@/lib/notebook/format";
import { ATLAS_NOTEBOOK_TITLE, structureToPage } from "@/lib/notebook/from-atlas";
import { editorHref } from "@/lib/notebook/links";
import { newPageItemId } from "@/lib/notebook/model";
import { addPage, createNotebook, updatePage } from "@/lib/notebook/sync";

/** The "Atlas 3D" notebook doesn't exist yet: it is created when she saves. */
const NEW_ATLAS = "novo-atlas";

/**
 * "Salvar no caderno" of a structure (the approved drawing): a new page with its name and 3 facts,
 * in the "Atlas 3D" notebook (created on first use) or another she picks. Works offline (the
 * notebook is local-first). She stays in the Atlas; the toast opens the page.
 */
export function SaveStructureSheet({
  structure,
  open,
  onClose,
}: {
  structure: Structure;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const userId = useAuth().user?.id;
  const notebooks = useNotebooks().data ?? [];
  const atlasNotebook = notebooks.find((n) => normalizeWords(n.title) === normalizeWords(ATLAS_NOTEBOOK_TITLE));
  const others = notebooks.filter((n) => n !== atlasNotebook);
  const [picked, setPicked] = useState<string | null>(null);
  const choice = picked ?? atlasNotebook?.id ?? NEW_ATLAS;
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!userId) return;
    setBusy(true);
    try {
      let pageId: string;
      let notebookTitle: string;
      if (choice === NEW_ATLAS) {
        // Its first page is the structure's.
        pageId = (await createNotebook(userId, { subjectId: null, title: ATLAS_NOTEBOOK_TITLE })).pageId;
        notebookTitle = ATLAS_NOTEBOOK_TITLE;
      } else {
        pageId = await addPage(userId, choice);
        notebookTitle = notebooks.find((n) => n.id === choice)?.title ?? "caderno";
      }
      await updatePage(userId, pageId, { elements: structureToPage(structure, newPageItemId) });
      toast({
        title: `${structure.name} salvo no caderno`,
        description: `Uma página nova em ${notebookTitle}.`,
        tone: "success",
        actions: [
          {
            label: "Abrir a página",
            onClick: () =>
              navigator.onLine ? router.push(editorHref(pageId)) : window.location.assign(editorHref(pageId)),
          },
        ],
      });
      setPicked(null);
      setBusy(false);
      onClose();
    } catch (error) {
      console.error("[lanima] salvar estrutura no caderno:", error);
      toast({ title: "Não foi possível salvar no caderno", tone: "danger" });
      setBusy(false);
    }
  };

  const row = (value: string, title: string, detail: string) => {
    const checked = choice === value;
    return (
      <button
        key={value}
        type="button"
        role="radio"
        aria-checked={checked}
        onClick={() => setPicked(value)}
        className={cn(
          "flex min-h-14 w-full items-center gap-3 rounded-md border-2 px-3 py-2 text-left",
          checked ? "border-btn bg-surface-alt" : "border-line hover:bg-surface-alt",
        )}
      >
        <NotebookPen aria-hidden size={20} strokeWidth={1.75} className="shrink-0 text-accent" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">{title}</span>
          <span className="text-xs text-fg-2">{detail}</span>
        </span>
      </button>
    );
  };

  return (
    <Sheet
      open={open}
      onClose={busy ? () => {} : onClose}
      title="Salvar no caderno"
      size="m"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button icon={NotebookPen} onClick={() => void save()} disabled={busy}>
            {busy ? "Salvando…" : "Salvar página"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-1 rounded-card bg-surface-alt p-3.5" aria-label="A página nova">
          <span className="text-xs text-fg-2">Uma página nova com</span>
          <strong className="text-base">{structure.name}</strong>
          <span className="text-[13px] leading-[19px] text-fg-2">{structure.facts.join(" · ")}</span>
        </section>
        <div className="flex flex-col gap-2">
          <span id="atlas-caderno" className="text-sm font-semibold">
            Em qual caderno?
          </span>
          <div role="radiogroup" aria-labelledby="atlas-caderno" className="flex flex-col gap-2">
            {atlasNotebook
              ? row(
                  atlasNotebook.id,
                  atlasNotebook.title,
                  `${pagesLabel(atlasNotebook.pages.length)} · as estruturas que você salvar`,
                )
              : row(NEW_ATLAS, ATLAS_NOTEBOOK_TITLE, "Criado agora · as estruturas que você salvar")}
            {others.map((n) => row(n.id, n.title, `${pagesLabel(n.pages.length)} · a página entra no fim`))}
          </div>
        </div>
        <p className="m-0 text-xs text-fg-2">Depois você escreve e desenha nela como em qualquer página.</p>
      </div>
    </Sheet>
  );
}
