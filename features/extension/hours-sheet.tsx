"use client";

import { ArrowLeft, CloudOff, Trash2, WifiOff } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Field, SelectField } from "@/components/ui/input";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import type { IsoDate } from "@/lib/dates/calendar";
import {
  formatMinutes,
  hoursFormSchema,
  shortDay,
  type HoursForm,
  type HoursRow,
  type ProjectRow,
  type TaskRow,
} from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { fieldErrors } from "@/lib/subjects/subjects";
import { friendlyError } from "@/lib/supabase/errors";
import { queueHours, unqueue, type QueuedItem } from "./outbox";
import { useDeleteHours } from "./queries";

/** A registration as the screen shows it: on the server, or still in this device's queue. */
export interface HoursEntry {
  id: string;
  worked_on: string;
  minutes: number;
  activity: string;
  task_id: string | null;
  /** Who registered them (null: still in this device's queue, so hers). */
  user_id: string | null;
  queued: boolean;
}

/** Hers: registered by her, or waiting in this device's queue. */
export function ownHours<T extends Pick<HoursEntry, "user_id" | "queued">>(
  entries: readonly T[],
  userId: string | undefined,
): T[] {
  return entries.filter((e) => e.queued || (userId !== undefined && e.user_id === userId));
}

/** The project's hours: the server's, plus those queued here that it doesn't have yet. */
export function projectHours(
  server: readonly HoursRow[],
  queue: readonly QueuedItem[],
  projectId: string,
): HoursEntry[] {
  const onServer = server.filter((h) => h.project_id === projectId);
  const known = new Set(onServer.map((h) => h.id));
  const queued = queue.flatMap((q) =>
    q.kind === "hours" && q.hours.project_id === projectId && !known.has(q.id)
      ? [{ ...q.hours, user_id: null, queued: true }]
      : [],
  );
  return [...onServer.map((h) => ({ ...h, queued: false })), ...queued].sort(
    (a, b) => b.worked_on.localeCompare(a.worked_on) || Number(b.queued) - Number(a.queued),
  );
}

interface HoursSheetProps {
  open: boolean;
  onClose: () => void;
  project: ProjectRow;
  tasks: readonly TaskRow[];
  /** Hers only (ownHours): each one registers and deletes her own. */
  entries: readonly HoursEntry[];
  today: IsoDate;
}

type Draft = Omit<HoursForm, "hours" | "minutes"> & { hours: string; minutes: string };

const emptyDraft = (today: IsoDate): Draft => ({
  worked_on: today,
  hours: "",
  minutes: "",
  activity: "",
  task_id: null,
});

function minutesOf(draft: Draft): number {
  return (Number(draft.hours) || 0) * 60 + (Number(draft.minutes) || 0);
}

/**
 * "Registrar horas" (approved drawing): date, hours and minutes, what was done and, optionally, the
 * card of the board. Works offline: it is kept on the device and goes up when the network is back.
 * Below, the last registrations; "Ver os N registros" lists them all, to delete one.
 */
export function HoursSheet({ open, onClose, project, tasks, entries, today }: HoursSheetProps) {
  const userId = useAuth().user?.id;
  const online = useOnline();
  const remove = useDeleteHours();
  const formId = useId();
  const [mode, setMode] = useState<"registrar" | "todos">("registrar");
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(today));
  const [errors, setErrors] = useState<Partial<Record<keyof HoursForm, string>>>({});
  const [busy, setBusy] = useState(false);
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setMode("registrar");
      setDraft(emptyDraft(today));
      setErrors({});
    }
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const total = minutesOf(draft);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = hoursFormSchema.safeParse({
      ...draft,
      hours: Number(draft.hours) || 0,
      minutes: Number(draft.minutes) || 0,
    });
    if (!parsed.success) {
      setErrors(fieldErrors<keyof HoursForm>(parsed.error.issues));
      return;
    }
    if (!userId) return;
    setBusy(true);
    const minutes = parsed.data.hours * 60 + parsed.data.minutes;
    await queueHours(userId, {
      id: crypto.randomUUID(),
      project_id: project.id,
      task_id: parsed.data.task_id,
      worked_on: parsed.data.worked_on,
      minutes,
      activity: parsed.data.activity,
    });
    setBusy(false);
    toast(
      navigator.onLine
        ? { title: `${formatMinutes(minutes)} registradas`, tone: "success" }
        : {
            title: `${formatMinutes(minutes)} guardadas no aparelho`,
            description: "Sobem sozinhas quando a internet voltar.",
          },
    );
    onClose();
  }

  function deleteEntry(entry: HoursEntry) {
    if (!userId) return;
    if (entry.queued) {
      void unqueue(userId, entry.id);
      return;
    }
    remove.mutate(entry.id, {
      onError: (error) =>
        toast({ title: "Não foi possível excluir o registro", description: friendlyError(error), tone: "danger" }),
    });
  }

  const taskTitle = (id: string | null) => (id ? tasks.find((t) => t.id === id)?.title : undefined);

  const list = (rows: readonly HoursEntry[], deletable: boolean) => (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((entry) => (
        <li key={entry.id} className="flex min-h-11 items-center gap-3 border-b border-line py-1.5 last:border-b-0">
          <span className="w-14 shrink-0 text-[13px] text-fg-2">{shortDay(entry.worked_on as IsoDate)}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm text-fg">{entry.activity}</span>
            {(entry.queued || taskTitle(entry.task_id)) && (
              <span className="flex items-center gap-1 truncate text-xs text-fg-2">
                {entry.queued && (
                  <>
                    <CloudOff aria-hidden size={13} strokeWidth={2} className="shrink-0" />
                    Na fila ·{" "}
                  </>
                )}
                {taskTitle(entry.task_id)}
              </span>
            )}
          </span>
          <span className="text-sm font-semibold text-fg tabular-nums">{formatMinutes(entry.minutes)}</span>
          {deletable && (
            <IconButton
              icon={Trash2}
              label={`Excluir ${formatMinutes(entry.minutes)} de “${entry.activity}”`}
              variant="ghost"
              size="s"
              disabled={!entry.queued && !online}
              onClick={() => deleteEntry(entry)}
            />
          )}
        </li>
      ))}
    </ul>
  );

  if (mode === "todos") {
    return (
      <Sheet open={open} onClose={onClose} title="Suas horas registradas" size="s">
        <div className="flex flex-col gap-3">
          <Button variant="ghost" size="s" icon={ArrowLeft} onClick={() => setMode("registrar")} className="self-start">
            Registrar horas
          </Button>
          <p className="type-caption m-0 text-fg-2">
            {formatMinutes(entries.reduce((sum, e) => sum + e.minutes, 0))} no total · {project.required_hours}h
            exigidas
          </p>
          {entries.length === 0 ? (
            <p className="type-body m-0 text-fg-2">Nenhum registro ainda.</p>
          ) : (
            list(entries, true)
          )}
          {!online && (
            <p className="type-caption m-0 text-fg-2">Sem internet, só os registros na fila podem ser excluídos.</p>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Registrar horas"
      description={`Somam nas suas horas: ${Math.floor(entries.reduce((s, e) => s + e.minutes, 0) / 60)}h de ${project.required_hours}h exigidas.`}
      size="s"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={busy}>
            {total > 0 ? `Registrar ${formatMinutes(total)}` : "Registrar"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {!online && (
          <p
            role="status"
            className="type-caption m-0 flex items-start gap-2 rounded-md bg-hl-yellow px-3 py-2.5 text-ink"
          >
            <WifiOff aria-hidden size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
            <span>
              <strong className="font-semibold">Sem internet.</strong> O registro fica guardado no aparelho e sobe
              sozinho quando a conexão voltar.
            </span>
          </p>
        )}
        {/* The date needs room for "28/11/2026" and its calendar button. */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="col-span-2 md:col-span-1">
            <DateField
              label="Data"
              value={draft.worked_on as IsoDate | ""}
              onValueChange={(day) => set("worked_on", day)}
              today={today}
              error={errors.worked_on}
            />
          </div>
          <Field
            label="Horas"
            inputMode="numeric"
            value={draft.hours}
            maxLength={2}
            placeholder="0"
            onChange={(e) => set("hours", e.target.value.replace(/\D/g, ""))}
            error={errors.hours}
          />
          <Field
            label="Minutos"
            inputMode="numeric"
            value={draft.minutes}
            maxLength={2}
            placeholder="0"
            onChange={(e) => set("minutes", e.target.value.replace(/\D/g, ""))}
            error={errors.minutes}
          />
        </div>
        <Field
          label="Atividade"
          placeholder="Ex.: Aferição de pressão na feira de saúde"
          value={draft.activity}
          maxLength={300}
          onChange={(e) => set("activity", e.target.value)}
          error={errors.activity}
        />
        <SelectField
          label="Tarefa do quadro (opcional)"
          value={draft.task_id ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            const task = tasks.find((t) => t.id === id);
            setDraft((d) => ({ ...d, task_id: id, activity: d.activity || task?.title || "" }));
          }}
        >
          <option value="">Nenhuma</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </SelectField>

        <section aria-label="Últimos registros" className="flex flex-col gap-1 border-t border-line pt-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="m-0 text-sm font-semibold text-fg">Últimos registros</h3>
            {entries.length > 0 && (
              <Button variant="ghost" size="s" onClick={() => setMode("todos")}>
                {entries.length === 1 ? "Ver o registro" : `Ver os ${entries.length} registros`}
              </Button>
            )}
          </div>
          {entries.length === 0 ? (
            <p className="type-caption m-0 text-fg-2">Nenhum registro ainda.</p>
          ) : (
            list(entries.slice(0, 3), false)
          )}
        </section>
      </form>
    </Sheet>
  );
}
