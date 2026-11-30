"use client";

import { Check, Trash2, WifiOff } from "lucide-react";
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
  teamMembers,
  type LabelColor,
  type TaskForm,
  type TaskRow,
  type TaskStatus,
  type TeamPerson,
} from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { SUBJECT_BG, SUBJECT_COLOR_LABEL } from "@/lib/subjects/colors";
import { fieldErrors } from "@/lib/subjects/subjects";
import { friendlyError } from "@/lib/supabase/errors";
import { MemberAvatar } from "@/features/groups/group-sheet";
import { useCreateTask, useDeleteTask, useSetAssignees, useUpdateTask } from "./queries";

interface TaskSheetProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  today: IsoDate;
  /** Editing this card; else a new one in `status`. */
  task?: TaskRow | null;
  status?: TaskStatus;
  /** The team (members chosen as responsible; anyone named as the card's author). */
  people: readonly TeamPerson[];
  /** Who is responsible for this card now. */
  assigned: readonly string[];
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
export function TaskSheet({
  open,
  onClose,
  projectId,
  today,
  task,
  status = "a_fazer",
  people,
  assigned,
}: TaskSheetProps) {
  const online = useOnline();
  const create = useCreateTask();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const setAssignees = useSetAssignees();
  const formId = useId();
  const [form, setForm] = useState<TaskForm>(() => formOf(task, status));
  const [who, setWho] = useState<string[]>(() => [...assigned]);
  const [errors, setErrors] = useState<Partial<Record<keyof TaskForm, string>>>({});
  const [lastKey, setLastKey] = useState("");
  const key = `${open}-${task?.id}-${status}`;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setForm(formOf(task, status));
      setWho([...assigned]);
      setErrors({});
    }
  }
  const set = <K extends keyof TaskForm>(k: K, v: TaskForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const busy = create.isPending || update.isPending || setAssignees.isPending;
  const members = teamMembers(people);
  // Alone in the project, there is nobody to choose.
  const choosing = members.length > 1;
  const author = task?.user_id ? people.find((p) => p.user_id === task.user_id) : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = taskFormSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof TaskForm>(parsed.error.issues));
      return;
    }
    try {
      const id = task
        ? (await update.mutateAsync({ id: task.id, form: parsed.data }), task.id)
        : (await create.mutateAsync({ projectId, form: parsed.data })).id;
      const changed = who.length !== assigned.length || who.some((p) => !assigned.includes(p));
      if (choosing && changed) await setAssignees.mutateAsync({ taskId: id, next: who });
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
        {choosing && (
          <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 text-[13px] font-semibold text-fg">Responsáveis</legend>
            <div className="flex flex-wrap gap-2">
              {members.map((person) => {
                const on = who.includes(person.user_id);
                return (
                  <button
                    key={person.user_id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setWho((list) => (on ? list.filter((p) => p !== person.user_id) : [...list, person.user_id]))
                    }
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm font-medium text-fg transition-colors duration-150",
                      on ? "border-accent bg-active" : "border-line-strong bg-surface",
                    )}
                  >
                    <MemberAvatar
                      name={person.name}
                      path={person.avatar_path}
                      userId={person.user_id}
                      me={person.is_me}
                      size={32}
                      // Her face has the chosen chip's color: a ring keeps the circle visible.
                      className={person.is_me ? "ring-2 ring-surface" : undefined}
                    />
                    {person.is_me ? "Você" : person.name || "Sem nome"}
                    {on && <Check aria-hidden size={16} strokeWidth={2} />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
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
        {choosing && task && (
          <p className="type-caption m-0 text-fg-2">
            Criada por {author ? (author.is_me ? "você" : author.name || "alguém da equipe") : "alguém que saiu"}.
          </p>
        )}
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
