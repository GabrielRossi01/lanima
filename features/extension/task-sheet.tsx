"use client";

import { Trash2, WifiOff } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Field, Label } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { IsoDate } from "@/lib/dates/calendar";
import {
  LABEL_COLORS,
  LABEL_SUGGESTIONS,
  TASK_STATUS_LABEL,
  TASK_STATUSES,
  taskFormSchema,
  type LabelColor,
  type TaskForm,
  type TaskRow,
  type TaskStatus,
} from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { SUBJECT_BG, SUBJECT_COLOR_LABEL } from "@/lib/subjects/colors";
import { fieldErrors } from "@/lib/subjects/subjects";
import { friendlyError } from "@/lib/supabase/errors";
import { useCreateTask, useDeleteTask, useUpdateTask } from "./queries";

interface TaskSheetProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  today: IsoDate;
  /** Editing this card; else a new one in `status`. */
  task?: TaskRow | null;
  status?: TaskStatus;
}

function formOf(task: TaskRow | null | undefined, status: TaskStatus): TaskForm {
  return {
    title: task?.title ?? "",
    notes: task?.notes ?? "",
    status: (task?.status as TaskStatus | undefined) ?? status,
    label: task?.label ?? "",
    label_color: (task?.label_color as LabelColor | null) ?? "celeste",
    due_date: task?.due_date ?? "",
  };
}

const STATUS_OPTIONS = TASK_STATUSES.map((value) => ({ value, label: TASK_STATUS_LABEL[value] }));

/**
 * A card of the board: new ("Nova tarefa", the "+" of a column) or opened by a tap. Its column can
 * change here too, the way to move it without dragging. The board needs the internet.
 */
export function TaskSheet({ open, onClose, projectId, today, task, status = "a_fazer" }: TaskSheetProps) {
  const online = useOnline();
  const create = useCreateTask();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const formId = useId();
  const [form, setForm] = useState<TaskForm>(() => formOf(task, status));
  const [errors, setErrors] = useState<Partial<Record<keyof TaskForm, string>>>({});
  const [lastKey, setLastKey] = useState("");
  const key = `${open}-${task?.id}-${status}`;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setForm(formOf(task, status));
      setErrors({});
    }
  }
  const set = <K extends keyof TaskForm>(k: K, v: TaskForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const busy = create.isPending || update.isPending;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = taskFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof TaskForm>(parsed.error.issues));
      return;
    }
    try {
      if (task) {
        await update.mutateAsync({ id: task.id, form: parsed.data });
      } else {
        await create.mutateAsync({ projectId, form: parsed.data });
      }
      onClose();
    } catch (error) {
      toast({ title: "Não foi possível salvar a tarefa", description: friendlyError(error), tone: "danger" });
    }
  }

  function deleteTask() {
    if (!task) return;
    onClose();
    remove.mutate(task.id, {
      onSuccess: () => toast({ title: "Tarefa excluída", description: task.title }),
      onError: (error) =>
        toast({ title: "Não foi possível excluir", description: friendlyError(error), tone: "danger" }),
    });
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? "Tarefa" : "Nova tarefa"}
      size="s"
      footer={
        <>
          {task && (
            <Button variant="ghost" icon={Trash2} onClick={deleteTask} disabled={!online} className="mr-auto">
              Excluir
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={busy || !online}>
            {busy ? "Salvando…" : task ? "Salvar" : "Adicionar"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {!online && (
          <p role="status" className="type-caption m-0 flex items-center gap-2 rounded-md bg-subtle px-3 py-2 text-fg">
            <WifiOff aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />O quadro precisa de internet para
            mudar. Você pode ler tudo e registrar horas sem conexão.
          </p>
        )}
        <Field
          label="Tarefa"
          placeholder="Ex.: Preparar folder sobre hipertensão"
          value={form.title}
          maxLength={300}
          onChange={(e) => set("title", e.target.value)}
          error={errors.title}
          autoFocus={!task}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-fg">Coluna</span>
          <SegmentedControl
            label="Coluna"
            options={STATUS_OPTIONS}
            value={form.status}
            onChange={(v) => set("status", v)}
          />
        </div>
        <LabelPicker
          label={form.label}
          color={form.label_color}
          error={errors.label}
          onLabel={(label) => set("label", label)}
          onColor={(color) => set("label_color", color)}
          onSuggestion={(label, color) => setForm((f) => ({ ...f, label, label_color: color }))}
        />
        <DateField
          label="Data (opcional)"
          value={form.due_date as IsoDate | ""}
          onValueChange={(day) => set("due_date", day)}
          today={today}
          error={errors.due_date}
        />
        <NotesField value={form.notes} error={errors.notes} onChange={(notes) => set("notes", notes)} />
      </form>
    </Sheet>
  );
}

function LabelPicker({
  label,
  color,
  error,
  onLabel,
  onColor,
  onSuggestion,
}: {
  label: string;
  color: LabelColor;
  error?: string;
  onLabel: (label: string) => void;
  onColor: (color: LabelColor) => void;
  onSuggestion: (label: string, color: LabelColor) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Field
        label="Etiqueta (opcional)"
        placeholder="Ex.: Material, Campo, Ética"
        value={label}
        maxLength={40}
        onChange={(e) => onLabel(e.target.value)}
        error={error}
      />
      <div role="group" aria-label="Sugestões de etiqueta" className="flex flex-wrap gap-1.5">
        {LABEL_SUGGESTIONS.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onSuggestion(s.label, s.color)}
            className={cn(
              "inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium text-ink",
              SUBJECT_BG[s.color],
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
      {label.trim() && (
        <div role="radiogroup" aria-label="Cor da etiqueta" className="flex flex-wrap gap-1">
          {LABEL_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === color}
              aria-label={SUBJECT_COLOR_LABEL[c]}
              onClick={() => onColor(c)}
              className="flex size-11 items-center justify-center rounded-full"
            >
              <span
                aria-hidden
                className={cn(
                  "size-7 rounded-full border-2 border-surface",
                  SUBJECT_BG[c],
                  c === color ? "shadow-[0_0_0_2px_var(--btn)]" : "shadow-[0_0_0_1px_var(--border-strong)]",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotesField({ value, error, onChange }: { value: string; error?: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Anotações (opcional)</Label>
      <textarea
        id={id}
        value={value}
        maxLength={2000}
        rows={3}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className="w-full resize-y rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-2 focus-visible:border-brand"
      />
      {error && <p className="type-caption m-0 text-danger-text">{error}</p>}
    </div>
  );
}
