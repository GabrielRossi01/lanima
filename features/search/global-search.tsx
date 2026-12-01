"use client";

import {
  BookOpen,
  BriefcaseBusiness,
  CalendarClock,
  CircleCheck,
  FileText,
  ListTree,
  NotebookPen,
  PersonStanding,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { SearchField } from "@/components/ui/input";
import { atlasHref, LAYER_LABEL, STRUCTURES } from "@/lib/atlas/model";
import { useFiles } from "@/features/files/queries";
import { useGoals } from "@/features/goals/queries";
import { useEvents, useProjects, useTasks } from "@/features/extension/queries";
import { useNotebooks } from "@/features/notebook/queries";
import { eventTimeLabel, localParts, shortDay, TASK_STATUS_LABEL, type TaskStatus } from "@/lib/extension/model";
import { extensionHref } from "@/lib/extension/links";
import { useAssessments, useSubjects, useTopics } from "@/features/subjects/queries";
import { cn } from "@/lib/cn";
import { formatDate, type IsoDate } from "@/lib/dates/calendar";
import { editorHref } from "@/lib/notebook/links";
import { SEARCH_KIND_LABEL, searchItems, type SearchItem, type SearchKind } from "@/lib/search/search";

const KIND_ICON: Record<SearchKind, LucideIcon> = {
  materia: BookOpen,
  topico: ListTree,
  avaliacao: CalendarClock,
  meta: CircleCheck,
  arquivo: FileText,
  nota: NotebookPen,
  extensao: BriefcaseBusiness,
  atlas: PersonStanding,
};

/**
 * Search at the top of Início: subjects, syllabus topics, assessments, goals, files, the notebook
 * (titles and the text of the text boxes), the extension project (projects, cards and meetings) and
 * the Atlas 3D's structures, accents and case ignored.
 */
export function GlobalSearch({ today, className }: { today: IsoDate | null; className?: string }) {
  const [query, setQuery] = useState("");
  const subjects = useSubjects().data ?? [];
  const topics = useTopics().data ?? [];
  const assessments = useAssessments().data ?? [];
  const goals = useGoals(today).data ?? [];
  const files = useFiles().data ?? [];
  const notebooks = useNotebooks().data ?? [];
  const projects = useProjects().data ?? [];
  const tasks = useTasks().data ?? [];
  const events = useEvents().data ?? [];
  const resultsId = useId();
  const projectName = new Map(projects.map((p) => [p.id, p.name]));

  const nameOf = new Map(subjects.map((s) => [s.id, s.name]));
  const items: SearchItem[] = [
    ...subjects.map((s) => ({
      kind: "materia" as const,
      id: s.id,
      title: s.name,
      detail: s.archived ? "arquivada" : (s.professor ?? ""),
      href: `/materias/${s.id}`,
    })),
    ...topics.map((t) => ({
      kind: "topico" as const,
      id: t.id,
      title: t.title,
      detail: nameOf.get(t.subject_id) ?? "",
      href: `/materias/${t.subject_id}`,
    })),
    ...assessments.map((a) => ({
      kind: "avaliacao" as const,
      id: a.id,
      title: a.title,
      detail: `${nameOf.get(a.subject_id) ?? ""} · ${formatDate(a.date)}${a.description ? ` · ${a.description}` : ""}`,
      href: `/materias/${a.subject_id}`,
    })),
    ...goals.map((g) => ({
      kind: "meta" as const,
      id: g.id,
      title: g.title,
      detail: `${g.subject_id ? `${nameOf.get(g.subject_id) ?? ""} · ` : ""}${formatDate(g.date)}`,
      href: "/inicio",
    })),
    ...files.map((f) => ({
      kind: "arquivo" as const,
      id: f.id,
      title: f.name,
      detail: f.subject_id ? (nameOf.get(f.subject_id) ?? "") : "Sem matéria",
      href: `/arquivos#arquivo-${f.id}`,
    })),
    // Notebooks by title, and the pages whose text boxes have the words.
    ...notebooks.flatMap((n) => {
      const subject = n.subjectId ? (nameOf.get(n.subjectId) ?? "") : "Sem matéria";
      const first = n.pages[0];
      const notebook: SearchItem[] = first
        ? [{ kind: "nota", id: n.id, title: n.title, detail: subject, href: editorHref(first.id) }]
        : [];
      const pages = n.pages.flatMap((p, i): SearchItem[] =>
        p.text
          ? [
              {
                kind: "nota",
                id: p.id,
                title: `${n.title} · pág. ${i + 1}`,
                detail: p.text.replace(/\s+/g, " ").slice(0, 90),
                body: p.text,
                href: editorHref(p.id),
              },
            ]
          : [],
      );
      return [...notebook, ...pages];
    }),
    // The extension project: projects, cards of the board and the schedule.
    ...projects.map((p) => ({
      kind: "extensao" as const,
      id: p.id,
      title: p.name,
      detail: p.archived_at ? "projeto arquivado" : `projeto${p.advisor ? ` · ${p.advisor}` : ""}`,
      href: extensionHref(p.id),
    })),
    ...tasks.map((t) => ({
      kind: "extensao" as const,
      id: t.id,
      title: t.title,
      detail: [projectName.get(t.project_id), TASK_STATUS_LABEL[t.status as TaskStatus], t.label]
        .filter(Boolean)
        .join(" · "),
      body: t.notes ?? undefined,
      href: extensionHref(t.project_id),
    })),
    ...events.map((e) => ({
      kind: "extensao" as const,
      id: e.id,
      title: e.title,
      detail: [
        projectName.get(e.project_id),
        `${shortDay(localParts(e.starts_at).day)}, ${eventTimeLabel(e.starts_at, e.ends_at)}`,
        e.place,
      ]
        .filter(Boolean)
        .join(" · "),
      href: extensionHref(e.project_id, "cronograma"),
    })),
    // The Atlas 3D's structures (their facts searched too: "Ranvier" finds the myelin sheath).
    ...STRUCTURES.map((s) => ({
      kind: "atlas" as const,
      id: s.id,
      title: s.name,
      detail: `Atlas 3D · ${LAYER_LABEL[s.layer]}`,
      body: s.facts.join(" "),
      href: atlasHref(s),
    })),
  ];
  const results = searchItems(items, query);
  const open = query.trim().length > 0;
  const kinds = [...new Set(results.map((r) => r.kind))];

  return (
    <div className={cn("relative", className)} onKeyDown={(e) => e.key === "Escape" && setQuery("")}>
      <SearchField
        value={query}
        onValueChange={setQuery}
        placeholder="Buscar matérias, provas…"
        // The results are a region of links under the field, not a listbox: no combobox semantics
        // (aria-expanded isn't allowed on a plain search field).
        aria-controls={open ? resultsId : undefined}
        className="w-full"
      />
      {open && (
        <div
          id={resultsId}
          role="region"
          aria-label="Resultados da busca"
          aria-live="polite"
          className="absolute inset-x-0 top-12 z-30 max-h-[60dvh] overflow-y-auto rounded-lg border border-line bg-surface p-2 shadow-float md:left-auto md:w-[min(420px,90vw)]"
        >
          {results.length === 0 ? (
            <p className="type-body m-0 px-2 py-3 text-fg-2">Nada encontrado para “{query.trim()}”.</p>
          ) : (
            kinds.map((kind) => (
              <section key={kind} aria-label={SEARCH_KIND_LABEL[kind]} className="py-1">
                <h3 className="type-overline m-0 px-2 py-1 text-fg-2">{SEARCH_KIND_LABEL[kind]}</h3>
                <ul className="m-0 list-none p-0">
                  {results
                    .filter((r) => r.kind === kind)
                    .map((r) => {
                      const Icon = KIND_ICON[r.kind];
                      return (
                        <li key={`${r.kind}-${r.id}`}>
                          <Link
                            href={r.href}
                            onClick={() => setQuery("")}
                            className="flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 text-fg no-underline hover:bg-surface-alt"
                          >
                            <Icon aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-accent" />
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate text-sm font-semibold">{r.title}</span>
                              {r.detail && <span className="truncate text-xs text-fg-2">{r.detail}</span>}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
