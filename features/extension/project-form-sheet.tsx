"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Field } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import type { IsoDate } from "@/lib/dates/calendar";
import { projectFormSchema, type ProjectForm, type ProjectRow } from "@/lib/extension/model";
import { fieldErrors } from "@/lib/subjects/subjects";
import { friendlyError } from "@/lib/supabase/errors";
import { useSaveProject } from "./queries";

interface ProjectFormSheetProps {
  open: boolean;
  onClose: () => void;
  today: IsoDate;
  /** Editing this project; else a new one. */
  project?: ProjectRow | null;
  onSaved?: (project: ProjectRow) => void;
}

type Draft = Omit<ProjectForm, "required_hours"> & { required_hours: string };

function draftOf(project?: ProjectRow | null): Draft {
  return {
    name: project?.name ?? "",
    advisor: project?.advisor ?? "",
    due_date: project?.due_date ?? "",
    required_hours: String(project?.required_hours ?? 60),
  };
}

/** "Novo projeto" and "Editar projeto": name, supervisor, final delivery and the hours it asks for. */
export function ProjectFormSheet({ open, onClose, today, project, onSaved }: ProjectFormSheetProps) {
  const save = useSaveProject();
  const formId = useId();
  const [draft, setDraft] = useState<Draft>(() => draftOf(project));
  const [errors, setErrors] = useState<Partial<Record<keyof ProjectForm, string>>>({});
  const [lastKey, setLastKey] = useState("");
  const key = `${open}-${project?.id}`;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setDraft(draftOf(project));
      setErrors({});
    }
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const hours = draft.required_hours.trim() === "" ? Number.NaN : Number(draft.required_hours);
    const parsed = projectFormSchema.safeParse({ ...draft, required_hours: hours });
    if (!parsed.success) {
      setErrors(fieldErrors<keyof ProjectForm>(parsed.error.issues));
      return;
    }
    try {
      const saved = await save.mutateAsync({ id: project?.id, form: parsed.data });
      toast({ title: project ? "Projeto salvo" : "Projeto criado", tone: "success" });
      onSaved?.(saved);
      onClose();
    } catch (error) {
      toast({ title: "Não foi possível salvar o projeto", description: friendlyError(error), tone: "danger" });
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={project ? "Editar projeto" : "Novo projeto de extensão"}
      size="s"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={save.isPending}>
            {save.isPending ? "Salvando…" : project ? "Salvar" : "Criar projeto"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Nome do projeto"
          placeholder="Ex.: Hipertensão na comunidade"
          value={draft.name}
          maxLength={200}
          onChange={(e) => set("name", e.target.value)}
          error={errors.name}
          autoFocus={!project}
        />
        <Field
          label="Orientação (opcional)"
          placeholder="Nome da professora ou do professor"
          value={draft.advisor}
          maxLength={120}
          onChange={(e) => set("advisor", e.target.value)}
          error={errors.advisor}
        />
        <DateField
          label="Entrega final (opcional)"
          value={draft.due_date as IsoDate | ""}
          onValueChange={(day) => set("due_date", day)}
          today={today}
          error={errors.due_date}
        />
        <Field
          label="Horas exigidas"
          inputMode="numeric"
          value={draft.required_hours}
          maxLength={4}
          onChange={(e) => set("required_hours", e.target.value.replace(/\D/g, ""))}
          error={errors.required_hours}
          hint="As horas de extensão que o curso pede para este projeto."
        />
      </form>
    </Sheet>
  );
}
