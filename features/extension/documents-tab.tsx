"use client";

import { Download, FileText, Link2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { IconTile } from "@/components/ui/icon-tile";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { FileList } from "@/features/files/file-list";
import { fileLink, useFiles, type StoredFile } from "@/features/files/queries";
import { KIND_ICONS } from "@/features/files/status-badge";
import { UploadPanel } from "@/features/files/upload-panel";
import { useFileStatuses } from "@/features/files/use-file-statuses";
import { useSubjects } from "@/features/subjects/queries";
import { formatBytes } from "@/lib/files/files";
import { useOnline } from "@/lib/hooks/use-online";
import { friendlyError } from "@/lib/supabase/errors";
import { teamMembers, type TeamPerson } from "@/lib/extension/model";
import { useLinkFiles, useTeamDocuments, type TeamDocument } from "./queries";

/**
 * Documentos (approved drawing): the project's files are files of Arquivos (they count in the
 * 250 MB and keep "Resumir em tópicos" and "Criar teste"). Sent here, they belong to the project;
 * "Ligar de Arquivos" brings ones already sent, or takes them out of the project.
 */
export function DocumentsTab({ projectId, people }: { projectId: string; people: readonly TeamPerson[] }) {
  const files = useFiles();
  const team = useTeamDocuments(projectId);
  const subjects = useSubjects();
  const online = useOnline();
  const [linking, setLinking] = useState(false);
  const own = (files.data ?? []).filter((f) => f.extension_project_id === projectId);
  const statuses = useFileStatuses(own);
  const others = team.data ?? [];
  const inTeam = teamMembers(people).length > 1 || others.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body m-0 text-fg-2">
          {inTeam
            ? "Os que você envia aparecem também em Arquivos e contam nos seus 250 MB. Os da equipe você abre e baixa; quem enviou decide se ficam no projeto."
            : "Os arquivos do projeto também aparecem em Arquivos e contam nos seus 250 MB."}
        </p>
        <Button variant="secondary" icon={Link2} onClick={() => setLinking(true)} disabled={!online || !files.data}>
          Ligar de Arquivos
        </Button>
      </div>
      <UploadPanel extensionProjectId={projectId} />
      {!files.data ? (
        <div aria-busy className="h-16 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
      ) : own.length === 0 && others.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Nenhum documento no projeto"
          description="Envie o termo de consentimento, o folder, os slides e os relatórios, ou ligue arquivos que já estão em Arquivos."
        />
      ) : (
        own.length > 0 && <FileList files={own} statuses={statuses} subjects={subjects.data ?? []} />
      )}
      {others.length > 0 && <TeamDocuments documents={others} people={people} online={online} />}
      <LinkFilesSheet
        open={linking}
        onClose={() => setLinking(false)}
        projectId={projectId}
        files={(files.data ?? []) as StoredFile[]}
      />
    </div>
  );
}

/** "Da equipe": the files the others tied to the project, to open or download (read only). */
function TeamDocuments({
  documents,
  people,
  online,
}: {
  documents: readonly TeamDocument[];
  people: readonly TeamPerson[];
  online: boolean;
}) {
  const nameOf = new Map(people.map((p) => [p.user_id, p.name]));
  async function open(doc: TeamDocument, download: boolean) {
    try {
      const url = await fileLink(doc, download);
      if (download) window.location.assign(url);
      else window.open(url, "_blank", "noopener");
    } catch (error) {
      toast({ title: "Não foi possível abrir o documento", description: friendlyError(error), tone: "danger" });
    }
  }
  return (
    <section aria-labelledby="docs-equipe" className="flex flex-col gap-2">
      <h2 id="docs-equipe" className="type-h2 m-0">
        Da equipe
      </h2>
      <ul aria-label="Documentos da equipe" className="m-0 flex list-none flex-col gap-1 p-0">
        {documents.map((doc) => {
          const icon = KIND_ICONS[doc.kind as keyof typeof KIND_ICONS] ?? FileText;
          return (
            <li
              key={doc.id}
              className="flex min-h-14 items-center gap-3 rounded-md border border-line bg-surface px-3 py-2"
            >
              <IconTile icon={icon} size={36} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-fg">{doc.name}</span>
                <span className="text-xs text-fg-2">
                  {formatBytes(doc.size_bytes)} · enviado por {nameOf.get(doc.user_id) || "alguém da equipe"}
                </span>
              </span>
              <Button variant="ghost" size="s" disabled={!online} onClick={() => void open(doc, false)}>
                Abrir
              </Button>
              <IconButton
                icon={Download}
                label={`Baixar ${doc.name}`}
                variant="ghost"
                size="s"
                disabled={!online}
                onClick={() => void open(doc, true)}
              />
            </li>
          );
        })}
      </ul>
      {!online && <p className="type-caption m-0 text-fg-2">Os documentos da equipe abrem quando houver internet.</p>}
    </section>
  );
}

function LinkFilesSheet({
  open,
  onClose,
  projectId,
  files,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  files: readonly StoredFile[];
}) {
  const link = useLinkFiles();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setChecked(new Set(files.filter((f) => f.extension_project_id === projectId).map((f) => f.id)));
  }
  const toLink = files.filter((f) => checked.has(f.id) && f.extension_project_id !== projectId).map((f) => f.id);
  const toUnlink = files.filter((f) => !checked.has(f.id) && f.extension_project_id === projectId).map((f) => f.id);

  async function save() {
    try {
      if (toLink.length > 0) await link.mutateAsync({ ids: toLink, projectId });
      if (toUnlink.length > 0) await link.mutateAsync({ ids: toUnlink, projectId: null });
      toast({ title: "Documentos do projeto atualizados", tone: "success" });
      onClose();
    } catch (error) {
      toast({ title: "Não foi possível ligar os arquivos", description: friendlyError(error), tone: "danger" });
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Ligar de Arquivos"
      description="Marque os arquivos que fazem parte do projeto. Eles continuam em Arquivos."
      size="m"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={link.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => void save()}
            disabled={link.isPending || (toLink.length === 0 && toUnlink.length === 0)}
          >
            {link.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </>
      }
    >
      {files.length === 0 ? (
        <p className="type-body m-0 text-fg-2">Nenhum arquivo em Arquivos ainda.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {files.map((file) => (
            <li key={file.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-alt">
                <input
                  type="checkbox"
                  checked={checked.has(file.id)}
                  onChange={(e) =>
                    setChecked((s) => {
                      const next = new Set(s);
                      if (e.target.checked) next.add(file.id);
                      else next.delete(file.id);
                      return next;
                    })
                  }
                  className="size-5 shrink-0 accent-[var(--btn)]"
                />
                <IconTile icon={KIND_ICONS[file.kind]} size={36} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-fg">{file.name}</span>
                  <span className="text-xs text-fg-2">
                    {formatBytes(file.size_bytes)}
                    {file.extension_project_id && file.extension_project_id !== projectId && " · em outro projeto"}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
