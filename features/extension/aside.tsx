"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { APP_TIME_ZONE } from "@/lib/dates/greeting";
import { hoursProgress, nextEvent, type EventRow, type HoursRow, type ProjectRow } from "@/lib/extension/model";

const meetingFormat = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: APP_TIME_ZONE,
});

/** "Seg, 30 nov · 16h" (or "16h30"). */
export function meetingWhen(iso: string): string {
  const parts = Object.fromEntries(meetingFormat.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const weekday = parts.weekday.replace(".", "");
  const month = parts.month.replace(".", "");
  const time = parts.minute === "00" ? `${parts.hour}h` : `${parts.hour}h${parts.minute}`;
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${parts.day} ${month} · ${time}`;
}

/** "Horas de extensão: 32h de 60h exigidas", with the green bar (Extensao.html). */
export function HoursCard({
  project,
  hours,
  children,
}: {
  project: ProjectRow;
  hours: readonly HoursRow[];
  children?: ReactNode;
}) {
  const minutes = hours.reduce((sum, h) => sum + h.minutes, 0);
  const progress = hoursProgress(minutes, project.required_hours);
  return (
    <Card padding="compact" className="flex flex-col gap-2.5">
      <span className="text-[13px] text-fg-2">Horas de extensão</span>
      <div className="flex items-baseline gap-1.5">
        <span className="font-serif text-4xl leading-10 font-semibold text-fg">{progress.done}h</span>
        <span className="text-sm text-fg-2">de {progress.required}h exigidas</span>
      </div>
      <ProgressBar value={progress.percent} label="Horas de extensão feitas" tone="success" className="[&>div]:h-2" />
      {children}
    </Card>
  );
}

export function NextMeetingCard({ events, now }: { events: readonly EventRow[]; now: Date }) {
  const next = nextEvent(events, now);
  return (
    <Card padding="compact" className="flex flex-col gap-1">
      <span className="text-[13px] text-fg-2">Próximo encontro</span>
      {next ? (
        <>
          <span className="text-[15px] font-semibold text-fg">{meetingWhen(next.starts_at)}</span>
          <span className="text-[13px] wrap-break-word text-fg-2">
            {[next.title, next.place].filter(Boolean).join(" · ")}
          </span>
        </>
      ) : (
        <span className="text-[13px] text-fg-2">Nenhum encontro marcado.</span>
      )}
    </Card>
  );
}
