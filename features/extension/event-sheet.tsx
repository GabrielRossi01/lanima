"use client";

import { Trash2, WifiOff } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Field, Label } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { TimeField } from "@/components/ui/time-field";
import { toast } from "@/components/ui/toast";
import type { IsoDate } from "@/lib/dates/calendar";
import { parseTime } from "@/lib/dates/time";
import {
  EVENT_KIND_LABEL,
  EVENT_KINDS,
  eventFormSchema,
  localParts,
  zonedIso,
  type EventKind,
  type EventRow,
} from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { friendlyError } from "@/lib/supabase/errors";
import { useDeleteEvent, useSaveEvent } from "./queries";

interface EventSheetProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  today: IsoDate;
  /** Editing this one; else a new one. */
  event?: EventRow | null;
}

interface Draft {
  title: string;
  kind: EventKind;
  day: IsoDate | "";
  start: string;
  end: string;
  place: string;
  notes: string;
}

/** `order`: both times are valid, but the end comes first (the time fields only show typing errors). */
type Errors = Partial<Record<"title" | "day" | "start" | "end" | "order" | "place" | "notes", string>>;

function draftOf(event: EventRow | null | undefined, today: IsoDate): Draft {
  if (!event) return { title: "", kind: "reuniao", day: today, start: "", end: "", place: "", notes: "" };
  const start = localParts(event.starts_at);
  return {
    title: event.title,
    kind: (EVENT_KINDS as readonly string[]).includes(event.kind) ? (event.kind as EventKind) : "reuniao",
    day: start.day,
    start: start.time,
    end: event.ends_at ? localParts(event.ends_at).time : "",
    place: event.place ?? "",
    notes: event.notes ?? "",
  };
}

const KIND_OPTIONS = EVENT_KINDS.map((value) => ({ value, label: EVENT_KIND_LABEL[value] }));

/** "Novo encontro" and editing one: meeting, visit, action or delivery, in São Paulo's time. */
export function EventSheet({ open, onClose, projectId, today, event }: EventSheetProps) {
  const online = useOnline();
  const save = useSaveEvent();
  const remove = useDeleteEvent();
  const formId = useId();
  const notesId = useId();
  const [draft, setDraft] = useState<Draft>(() => draftOf(event, today));
  const [errors, setErrors] = useState<Errors>({});
  const [lastKey, setLastKey] = useState("");
  const key = `${open}-${event?.id}`;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setDraft(draftOf(event, today));
      setErrors({});
    }
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function submit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const start = parseTime(draft.start);
    const end = draft.end.trim() ? parseTime(draft.end) : null;
    const found: Errors = {};
    if (!draft.day) found.day = "Escolha a data.";
    if (!start) found.start = "Use o formato 16:00.";
    if (draft.end.trim() && !end) found.end = "Use o formato 18:00.";
    if (Object.keys(found).length > 0) return setErrors(found);
    const input = {
      title: draft.title,
      kind: draft.kind,
      starts_at: zonedIso(draft.day as IsoDate, start!),
      ends_at: end ? zonedIso(draft.day as IsoDate, end) : null,
      place: draft.place,
      notes: draft.notes,
    };
    const parsed = eventFormSchema.safeParse(input);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        const name = field === "ends_at" ? "order" : field === "starts_at" ? "start" : field;
        if (typeof name === "string" && !(name in next)) next[name as keyof Errors] = issue.message;
      }
      return setErrors(next);
    }
    try {
      await save.mutateAsync({ id: event?.id, projectId, input: parsed.data });
      toast({ title: event ? "Encontro salvo" : "Encontro marcado", tone: "success" });
      onClose();
    } catch (error) {
      toast({ title: "Não foi possível salvar o encontro", description: friendlyError(error), tone: "danger" });
    }
  }

  function deleteEvent() {
    if (!event) return;
    onClose();
    remove.mutate(event.id, {
      onSuccess: () => toast({ title: "Encontro excluído", description: event.title }),
      onError: (error) =>
        toast({ title: "Não foi possível excluir", description: friendlyError(error), tone: "danger" }),
    });
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={event ? "Encontro" : "Novo encontro"}
      size="s"
      footer={
        <>
          {event && (
            <Button variant="ghost" icon={Trash2} onClick={deleteEvent} disabled={!online} className="mr-auto">
              Excluir
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={save.isPending || !online}>
            {save.isPending ? "Salvando…" : event ? "Salvar" : "Marcar"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {!online && (
          <p role="status" className="type-caption m-0 flex items-center gap-2 rounded-md bg-subtle px-3 py-2 text-fg">
            <WifiOff aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />O cronograma precisa de internet
            para mudar.
          </p>
        )}
        <Field
          label="Nome"
          placeholder="Ex.: Reunião com a orientadora"
          value={draft.title}
          maxLength={200}
          onChange={(e) => set("title", e.target.value)}
          error={errors.title}
          autoFocus={!event}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-fg">Tipo</span>
          <SegmentedControl label="Tipo" options={KIND_OPTIONS} value={draft.kind} onChange={(v) => set("kind", v)} />
        </div>
        <DateField
          label="Data"
          value={draft.day}
          onValueChange={(day) => set("day", day)}
          today={today}
          error={errors.day}
        />
        <div className="grid grid-cols-2 gap-3">
          <TimeField label="Início" value={draft.start} onValueChange={(v) => set("start", v)} error={errors.start} />
          <TimeField label="Fim (opcional)" value={draft.end} onValueChange={(v) => set("end", v)} error={errors.end} />
          {errors.order && <p className="type-caption col-span-2 m-0 -mt-1 text-danger-text">{errors.order}</p>}
        </div>
        <Field
          label="Local (opcional)"
          placeholder="Ex.: sala 12, UBS Vila Nova"
          value={draft.place}
          maxLength={200}
          onChange={(e) => set("place", e.target.value)}
          error={errors.place}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={notesId}>Anotações (opcional)</Label>
          <textarea
            id={notesId}
            value={draft.notes}
            maxLength={2000}
            rows={3}
            onChange={(e) => set("notes", e.target.value)}
            className="w-full resize-y rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-2 focus-visible:border-brand"
          />
        </div>
      </form>
    </Sheet>
  );
}
