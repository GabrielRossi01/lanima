"use client";

import { CalendarDays, Plus } from "lucide-react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { daysBetween, monthTitle, type IsoDate } from "@/lib/dates/calendar";
import {
  EVENT_KIND_COLOR,
  EVENT_KIND_LABEL,
  EVENT_KINDS,
  eventTimeLabel,
  localParts,
  shortDay,
  weekdayShort,
  type EventKind,
  type EventRow,
  type ProjectRow,
  type TaskRow,
} from "@/lib/extension/model";
import { SUBJECT_BG } from "@/lib/subjects/colors";
import { NextMeetingCard } from "./aside";

interface Item {
  key: string;
  day: IsoDate;
  title: string;
  meta: string;
  kind: EventKind;
  past: boolean;
  /** The project's final delivery: from its due date, not an event of the list. */
  final: boolean;
  event?: EventRow;
}

function kindOf(kind: string): EventKind {
  return (EVENT_KINDS as readonly string[]).includes(kind) ? (kind as EventKind) : "reuniao";
}

/** The schedule in time order, with the final delivery as its last milestone. */
export function scheduleItems(events: readonly EventRow[], project: ProjectRow, now: Date, today: IsoDate): Item[] {
  const items: Item[] = events.map((event) => ({
    key: event.id,
    day: localParts(event.starts_at).day,
    title: event.title,
    meta: [eventTimeLabel(event.starts_at, event.ends_at), event.place].filter(Boolean).join(" · "),
    kind: kindOf(event.kind),
    past: Date.parse(event.ends_at ?? event.starts_at) < now.getTime(),
    final: false,
    event,
  }));
  if (project.due_date) {
    items.push({
      key: "entrega-final",
      day: project.due_date,
      title: "Entrega final do projeto",
      meta: "Relatório com horas, tarefas e fotos",
      kind: "entrega",
      past: project.due_date < today,
      final: true,
    });
  }
  return items.sort((a, b) => a.day.localeCompare(b.day) || Number(a.final) - Number(b.final));
}

const chip = (kind: EventKind) =>
  cn(
    "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap text-ink",
    SUBJECT_BG[EVENT_KIND_COLOR[kind]],
  );

interface ScheduleTabProps {
  project: ProjectRow;
  events: readonly EventRow[];
  tasks: readonly TaskRow[];
  now: Date;
  today: IsoDate;
  online: boolean;
  onOpen: (event: EventRow) => void;
  onNew: () => void;
}

/** Cronograma (approved drawing): by month, a "Hoje" line between done and coming, and the final delivery. */
export function ScheduleTab({ project, events, tasks, now, today, online, onOpen, onNew }: ScheduleTabProps) {
  const items = scheduleItems(events, project, now, today);
  const months = new Map<string, Item[]>();
  for (const item of items) {
    const key = item.day.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), item]);
  }
  const firstComing = items.find((i) => !i.past)?.key;
  const showToday = items.some((i) => i.past) && firstComing !== undefined;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
      <div className="flex min-w-0 flex-col gap-5">
        {items.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Nenhum encontro marcado"
            description="Marque reuniões com a orientação, visitas, ações e entregas do projeto."
            action={
              <Button icon={Plus} onClick={onNew} disabled={!online}>
                Novo encontro
              </Button>
            }
          />
        ) : (
          [...months.entries()].map(([month, list]) => (
            <section key={month} aria-label={monthTitle(`${month}-01`)} className="flex flex-col gap-2">
              <h2 className="m-0 text-[13px] font-semibold tracking-wide text-fg-2 uppercase">
                {monthTitle(`${month}-01`)}
              </h2>
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {list.map((item) => (
                  <Fragment key={item.key}>
                    {showToday && item.key === firstComing && (
                      <li
                        aria-label="Hoje"
                        className="flex items-center gap-2.5 text-xs font-semibold text-success-text"
                      >
                        <span>Hoje</span>
                        <span aria-hidden className="h-0.5 flex-1 rounded-full bg-success" />
                      </li>
                    )}
                    <li>
                      <Row item={item} onOpen={onOpen} />
                    </li>
                  </Fragment>
                ))}
              </ol>
            </section>
          ))
        )}
      </div>

      <aside
        aria-label="Resumo do cronograma"
        className="grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:grid-cols-1"
      >
        {project.due_date && <DeliveryCard due={project.due_date} today={today} tasks={tasks} />}
        <NextMeetingCard events={events} now={now} />
        <Card padding="compact" className="flex flex-col gap-2.5">
          <span className="text-[13px] text-fg-2">Tipos</span>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_KINDS.map((kind) => (
              <span key={kind} className={chip(kind)}>
                {EVENT_KIND_LABEL[kind]}
              </span>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  );
}

function Row({ item, onOpen }: { item: Item; onOpen: (event: EventRow) => void }) {
  const body = (
    <>
      <span className="flex w-12 shrink-0 flex-col items-center">
        <span className="font-serif text-2xl leading-7 font-semibold text-fg">{Number(item.day.slice(8))}</span>
        <span className="text-xs text-fg-2">{weekdayShort(item.day)}</span>
      </span>
      <span aria-hidden className="w-px self-stretch bg-line" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <span
          className={cn("text-[15px] leading-5 font-semibold wrap-break-word", item.past ? "text-fg-2" : "text-fg")}
        >
          {item.title}
        </span>
        <span className="text-[13px] wrap-break-word text-fg-2">{item.meta}</span>
      </span>
      <span className={chip(item.kind)}>{EVENT_KIND_LABEL[item.kind]}</span>
    </>
  );
  const classes = cn(
    "flex w-full items-center gap-3.5 rounded-lg bg-surface py-3 pr-4 pl-2",
    item.final ? "border-2 border-brand" : "border border-line",
    item.past && "opacity-75",
  );
  if (!item.event) return <div className={classes}>{body}</div>;
  const event = item.event;
  return (
    <button type="button" onClick={() => onOpen(event)} className={cn(classes, "hover:bg-surface-alt")}>
      {body}
    </button>
  );
}

function DeliveryCard({ due, today, tasks }: { due: IsoDate; today: IsoDate; tasks: readonly TaskRow[] }) {
  const days = daysBetween(today, due);
  const open = tasks.filter((t) => t.status !== "feito").length;
  const big = days > 1 ? String(days) : days === 1 ? "Amanhã" : days === 0 ? "Hoje" : "Passou";
  const rest =
    days > 1
      ? `dias · ${weekdayShort(due)}, ${shortDay(due)}`
      : days < 0
        ? `há ${-days} ${days === -1 ? "dia" : "dias"} · ${shortDay(due)}`
        : shortDay(due);
  return (
    <Card padding="compact" className="flex flex-col gap-1.5">
      <span className="text-[13px] text-fg-2">Entrega final</span>
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span className="font-serif text-4xl leading-10 font-semibold text-fg">{big}</span>
        <span className="text-sm text-fg-2">{rest}</span>
      </div>
      <span className="text-[13px] text-fg-2">
        {open === 0
          ? "Todas as tarefas feitas"
          : open === 1
            ? "1 tarefa ainda não feita"
            : `${open} tarefas ainda não feitas`}
      </span>
    </Card>
  );
}
