"use client";

import { BriefcaseBusiness } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { extensionHref } from "@/lib/extension/links";
import { nextEvent } from "@/lib/extension/model";
import { meetingWhen } from "./aside";
import { useEvents, useProjects } from "./queries";

/**
 * "Próximo encontro" of the extension project on Início (section 7.8): the next meeting, visit or
 * action of the projects in use. Nothing when none is coming.
 */
export function ExtensionMeetingCard({ now }: { now: Date }) {
  const projects = useProjects().data ?? [];
  const events = useEvents().data ?? [];
  const active = new Map(projects.filter((p) => !p.archived_at).map((p) => [p.id, p.name]));
  const next = nextEvent(
    events.filter((e) => active.has(e.project_id)),
    now,
  );
  if (!next) return null;
  return (
    <Card className="gap-2">
      <span className="flex items-center gap-2 text-[13px] text-fg-2">
        <BriefcaseBusiness aria-hidden size={16} strokeWidth={1.75} />
        Extensão · próximo encontro
      </span>
      <span className="text-[15px] font-semibold text-fg">{meetingWhen(next.starts_at)}</span>
      <span className="text-[13px] wrap-break-word text-fg-2">
        {[next.title, next.place, active.get(next.project_id)].filter(Boolean).join(" · ")}
      </span>
      <ButtonLink href={extensionHref(next.project_id, "cronograma")} variant="ghost" size="s" className="self-start">
        Abrir cronograma
      </ButtonLink>
    </Card>
  );
}
