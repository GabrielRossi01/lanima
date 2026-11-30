"use client";

import {
  Archive,
  ArchiveRestore,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  FileDown,
  ImagePlus,
  LogOut,
  Share2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { todayIn, type IsoDate } from "@/lib/dates/calendar";
import {
  assigneesByTask,
  coordinates,
  nextCoordinator,
  pickProject,
  shortDay,
  sortProjects,
  teamLabel,
  teamMembers,
  type EventRow,
  type ProjectRow,
  type TaskRow,
  type TaskStatus,
} from "@/lib/extension/model";
import { useNow } from "@/lib/hooks/use-now";
import { useOnline } from "@/lib/hooks/use-online";
import { errorTag, friendlyError } from "@/lib/supabase/errors";
import { useAuth } from "@/features/auth/auth-provider";
import { addPhotos } from "./add-photos";
import { HoursCard, NextMeetingCard } from "./aside";
import { Board } from "./board";
import { DocumentsTab } from "./documents-tab";
import { EventSheet } from "./event-sheet";
import { GalleryPreviewCard, GalleryTab, projectPhotos } from "./gallery-tab";
import { HoursSheet, ownHours, projectHours } from "./hours-sheet";
import { JoinProjectForm } from "./join-project";
import { useOutbox } from "./outbox";
import { PhotoViewer } from "./photo-viewer";
import { chooseProject, loadChosenProject, useChosenProject } from "./prefs";
import { ProjectFormSheet } from "./project-form-sheet";
import {
  teamError,
  useArchiveProject,
  useAssignees,
  useDeleteProject,
  useEvents,
  useHours,
  useLeaveProject,
  usePhotos,
  useProjects,
  useTasks,
  useTeam,
} from "./queries";
import { ScheduleTab } from "./schedule-tab";
import { TaskSheet } from "./task-sheet";
import { ReportSheet, type ReportScope } from "./report-sheet";
import { shareProjectInvite, TeamTab } from "./team-tab";
import { useExtensionLive } from "./use-extension-live";

const TABS = [
  { value: "quadro", label: "Quadro" },
  { value: "galeria", label: "Galeria" },
  { value: "cronograma", label: "Cronograma" },
  { value: "documentos", label: "Documentos" },
  { value: "equipe", label: "Equipe" },
] as const;

type TaskEditing = { task: TaskRow | null; status: TaskStatus } | null;

/** Projeto de extensão (Extensao.html): header, tabs, the board and its side column. */
export function ExtensionView() {
  const now = useNow();
  const online = useOnline();
  const projects = useProjects();
  const tasks = useTasks();
  const hours = useHours();
  const events = useEvents();
  const photos = usePhotos();
  const userId = useAuth().user?.id;
  const chosen = useChosenProject((s) => s.id);
  const [viewing, setViewing] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const pickerRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const pickerId = useId();
  const cameraId = useId();
  const params = useSearchParams();
  // ?aba= opens a tab (the search's meetings open Cronograma).
  const [tab, setTab] = useState<string>(() => {
    const asked = params.get("aba");
    return TABS.some((t) => t.value === asked) ? asked! : "quadro";
  });
  const [creating, setCreating] = useState(false);
  const [editingProject, setEditingProject] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [taskEditing, setTaskEditing] = useState<TaskEditing>(null);
  const [registering, setRegistering] = useState(false);
  const [eventEditing, setEventEditing] = useState<{ event: EventRow | null } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const queue = useOutbox((s) => s.items);
  const archive = useArchiveProject();
  const remove = useDeleteProject();
  const leave = useLeaveProject();
  const current = projects.data ? pickProject(projects.data, chosen) : null;
  const team = useTeam(current?.id);
  const assignees = useAssignees();
  useExtensionLive(current?.id);

  // A link from the search or Início (?projeto=) opens that project, and it stays the chosen one.
  const linkedProject = params.get("projeto");
  useEffect(() => {
    if (linkedProject) chooseProject(linkedProject);
    else loadChosenProject();
  }, [linkedProject]);

  const today = now ? todayIn(now) : null;
  const failed = projects.error ?? tasks.error ?? hours.error ?? events.error ?? photos.error;
  const ready = projects.data && tasks.data && hours.data && events.data && photos.data && today && now;

  if (!ready) {
    return failed ? (
      <Card>
        <p className="type-body m-0">Não foi possível carregar o projeto de extensão.</p>
        <p className="type-caption m-0 text-fg-2">extensão: {errorTag(failed)}</p>
      </Card>
    ) : (
      <div aria-busy className="flex flex-col gap-5">
        <div className="h-20 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
        <div className="h-96 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
      </div>
    );
  }

  const project = current;
  const formSheet = (
    <ProjectFormSheet
      open={creating || editingProject}
      onClose={() => {
        setCreating(false);
        setEditingProject(false);
      }}
      today={today!}
      project={editingProject ? project : null}
      onSaved={(saved) => chooseProject(saved.id)}
    />
  );

  if (!project) {
    return (
      <>
        <EmptyState
          icon={BriefcaseBusiness}
          title="Seu projeto de extensão"
          description="Organize as tarefas, as horas, as fotos e os encontros do projeto num lugar só, até a entrega do relatório."
          action={
            <div className="flex w-full max-w-xs flex-col items-center gap-2">
              <Button icon={Plus} onClick={() => setCreating(true)} disabled={!online}>
                Criar projeto
              </Button>
              {!online && <p className="type-caption m-0 text-fg-2">Para criar um projeto, conecte-se à internet.</p>}
              <p className="type-caption mt-3 mb-0 text-fg-2">Alguém da turma já criou o projeto?</p>
              <JoinProjectForm
                online={online}
                onJoined={(id) => {
                  chooseProject(id);
                  setTab("equipe");
                }}
              />
            </div>
          }
        />
        {formSheet}
      </>
    );
  }

  const own = (rows: readonly { project_id: string }[]) => rows.filter((r) => r.project_id === project.id);
  const projectTasks = own(tasks.data!) as TaskRow[];
  const projectEvents = own(events.data!) as EventRow[];
  // Everyone's hours (the report, the team's total) and hers (what she owes and manages).
  const entries = projectHours(hours.data!, queue, project.id);
  const myEntries = ownHours(entries, userId);
  const nameOf = new Map((team.data ?? []).map((p) => [p.user_id, p.name]));
  const gallery = projectPhotos(photos.data!, queue, project.id).map((p) =>
    p.user_id ? { ...p, author: nameOf.get(p.user_id) || undefined } : p,
  );
  const byTask = assigneesByTask(assignees.data ?? [], team.data ?? []);

  async function sendPhotos(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (picked.length === 0 || !userId) return;
    const result = await addPhotos(userId, project!.id, picked);
    if (result.added > 0) {
      toast({
        title: result.added === 1 ? "Foto adicionada" : `${result.added} fotos adicionadas`,
        description: navigator.onLine ? "Enviando para a galeria." : "Ficam na fila e sobem quando a internet voltar.",
        tone: "success",
      });
      setTab("galeria");
    }
    for (const { name, reason } of result.refused) {
      toast({ title: `Não foi possível adicionar ${name}`, description: reason, tone: "danger" });
    }
  }

  /** Each person's hours (from the registrations, so those queued here count as hers). */
  function minutesByPerson(): Map<string, number> {
    const totals = new Map<string, number>();
    for (const h of entries) {
      const who = h.user_id ?? userId ?? "";
      totals.set(who, (totals.get(who) ?? 0) + h.minutes);
    }
    return totals;
  }

  /** The PDF; in a team, with her hours only or the whole team's (no scope: a one-person project). */
  async function exportReport(how: "baixar" | "compartilhar", scope: ReportScope | null = null) {
    if (!userId || exporting) return;
    setMenuOpen(false);
    setExporting(true);
    try {
      const { makeReportPdf, downloadReport, shareReport } = await import("./export-report");
      const everyone = people ?? [];
      const nameOf = (id: string | null) =>
        everyone.find((p) => p.user_id === (id ?? userId))?.name ||
        (id === null || id === userId ? "Você" : "Sem nome");
      const totals = minutesByPerson();
      const pdf = await makeReportPdf({
        userId,
        project: project!,
        tasks: projectTasks,
        hours:
          scope === "minhas"
            ? myEntries
            : scope === "equipe"
              ? entries.map((h) => ({ ...h, name: nameOf(h.user_id) }))
              : entries,
        scope:
          scope === "minhas"
            ? { kind: "minhas", name: nameOf(userId) }
            : scope === "equipe"
              ? {
                  kind: "equipe",
                  // Members, then who left hours behind.
                  people: everyone
                    .filter((p) => p.is_member || (totals.get(p.user_id) ?? 0) > 0)
                    .map((p) => ({ name: p.name || "Sem nome", minutes: totals.get(p.user_id) ?? 0 })),
                }
              : undefined,
        photos: gallery,
      });
      setReporting(false);
      if (how === "baixar") {
        downloadReport(pdf);
        toast({ title: "Relatório baixado", description: pdf.fileName, tone: "success" });
      } else {
        const result = await shareReport(pdf, `Relatório · ${project!.name}`);
        if (result === "baixado") toast({ title: "Relatório baixado", description: pdf.fileName, tone: "success" });
      }
    } catch (error) {
      console.error("[lanima] relatório:", error);
      toast({ title: "Não foi possível gerar o relatório", tone: "danger" });
    } finally {
      setExporting(false);
    }
  }

  const leads = coordinates(project, userId);
  const people = team.data;
  const members = people ? teamMembers(people) : [];
  const alone = members.length <= 1;
  const heir = people ? nextCoordinator(people) : null;
  const subtitle = [
    teamLabel(members.length),
    project.advisor && `Orientação: ${project.advisor}`,
    project.due_date && `entrega final em ${shortDay(project.due_date)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1">
            <h1 className="type-page-title m-0 wrap-break-word">{project.name}</h1>
            <IconButton
              icon={ChevronDown}
              label="Trocar de projeto"
              variant="ghost"
              onClick={() => setSwitching(true)}
            />
          </div>
          {subtitle && (
            <p className="type-body mt-1 mb-0 text-fg-2">{subtitle.charAt(0).toUpperCase() + subtitle.slice(1)}</p>
          )}
          {project.archived_at && <p className="type-caption m-0 font-semibold text-warning-text">Arquivado</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Photos work offline: they wait on the device. */}
          {(tab === "quadro" || tab === "galeria") && (
            <Button
              variant={tab === "galeria" ? "primary" : "secondary"}
              icon={ImagePlus}
              onClick={() => pickerRef.current?.click()}
            >
              Enviar fotos
            </Button>
          )}
          {tab === "quadro" && (
            <Button icon={Plus} onClick={() => setTaskEditing({ task: null, status: "a_fazer" })} disabled={!online}>
              Nova tarefa
            </Button>
          )}
          {tab === "cronograma" && (
            <Button icon={Plus} onClick={() => setEventEditing({ event: null })} disabled={!online}>
              Novo encontro
            </Button>
          )}
          {tab === "equipe" && (
            <Button icon={UserPlus} onClick={() => void shareProjectInvite(project)}>
              Convidar
            </Button>
          )}
          <IconButton icon={MoreHorizontal} label="Mais ações do projeto" onClick={() => setMenuOpen(true)} />
        </div>
      </header>

      <Tabs value={tab} onChange={setTab}>
        <TabList label="Seções do projeto" tabs={TABS} className="mb-5" />

        <TabPanel value="quadro">
          {/* The side column only beside the board from 1280 px: on a Galaxy Tab lying down (1024) the
              board needs the width, and the summary goes under it, its two cards side by side. */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
            <div className="flex min-w-0 flex-col gap-3">
              {!online && (
                <p role="status" className="type-caption m-0 text-fg-2">
                  Sem internet: o quadro fica só para leitura até a conexão voltar.
                </p>
              )}
              <Board
                tasks={projectTasks}
                assignees={byTask}
                today={today!}
                onOpen={(task) => setTaskEditing({ task, status: task.status as TaskStatus })}
                onAdd={(status) => setTaskEditing({ task: null, status })}
              />
            </div>
            <aside
              aria-label="Resumo do projeto"
              className="grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:grid-cols-1"
            >
              <HoursCard
                project={project}
                entries={myEntries}
                teamMinutes={alone ? null : entries.reduce((sum, h) => sum + h.minutes, 0)}
              >
                <Button variant="secondary" size="s" icon={Plus} onClick={() => setRegistering(true)}>
                  Registrar horas
                </Button>
              </HoursCard>
              <GalleryPreviewCard photos={gallery} onSeeAll={() => setTab("galeria")} />
              <NextMeetingCard events={projectEvents} now={now!} />
            </aside>
          </div>
        </TabPanel>
        <TabPanel value="galeria">
          <GalleryTab
            photos={gallery}
            today={today!}
            onOpen={setViewing}
            onPick={() => pickerRef.current?.click()}
            onCamera={() => cameraRef.current?.click()}
          />
        </TabPanel>
        <TabPanel value="cronograma">
          <ScheduleTab
            project={project}
            events={projectEvents}
            tasks={projectTasks}
            now={now!}
            today={today!}
            online={online}
            onOpen={(event) => setEventEditing({ event })}
            onNew={() => setEventEditing({ event: null })}
          />
        </TabPanel>
        <TabPanel value="documentos">
          <DocumentsTab projectId={project.id} people={people ?? []} />
        </TabPanel>
        <TabPanel value="equipe">
          <TeamTab
            project={project}
            people={people}
            leads={leads}
            online={online}
            onLeave={() => (alone && leads ? setDeleting(true) : setLeaving(true))}
          />
        </TabPanel>
      </Tabs>

      <label htmlFor={pickerId} className="sr-only">
        Escolher fotos para a galeria
      </label>
      <input
        ref={pickerRef}
        id={pickerId}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void sendPhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <label htmlFor={cameraId} className="sr-only">
        Tirar foto para a galeria
      </label>
      <input
        ref={cameraRef}
        id={cameraId}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void sendPhotos(e.target.files);
          e.target.value = "";
        }}
      />
      <PhotoViewer photos={gallery} index={viewing} onIndex={setViewing} />

      <HoursSheet
        open={registering}
        onClose={() => setRegistering(false)}
        project={project}
        tasks={projectTasks}
        entries={myEntries}
        today={today!}
      />

      <EventSheet
        open={eventEditing !== null}
        onClose={() => setEventEditing(null)}
        projectId={project.id}
        today={today!}
        event={eventEditing?.event}
      />

      <TaskSheet
        open={taskEditing !== null}
        onClose={() => setTaskEditing(null)}
        projectId={project.id}
        today={today!}
        task={taskEditing?.task}
        status={taskEditing?.status}
        people={team.data ?? []}
        assigned={taskEditing?.task ? (byTask.get(taskEditing.task.id) ?? []).map((p) => p.user_id) : []}
      />

      <ProjectSwitcher
        open={switching}
        onClose={() => setSwitching(false)}
        projects={projects.data!}
        current={project.id}
        onNew={() => {
          setSwitching(false);
          setCreating(true);
        }}
        onJoined={() => {
          setSwitching(false);
          setTab("equipe");
        }}
        online={online}
      />

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Ações do projeto" size="s">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {/* The report is made on the device: it works offline too. */}
          {alone ? (
            <>
              <MenuItem
                icon={FileDown}
                label="Baixar relatório em PDF"
                disabled={exporting}
                onClick={() => void exportReport("baixar")}
              />
              <MenuItem
                icon={Share2}
                label="Compartilhar relatório"
                disabled={exporting}
                onClick={() => void exportReport("compartilhar")}
              />
            </>
          ) : (
            // In a team: whose hours go in, first.
            <MenuItem
              icon={FileDown}
              label="Relatório em PDF"
              disabled={exporting}
              onClick={() => {
                setMenuOpen(false);
                setReporting(true);
              }}
            />
          )}
          {leads ? (
            <>
              <MenuItem
                icon={Pencil}
                label="Editar projeto"
                disabled={!online}
                onClick={() => {
                  setMenuOpen(false);
                  setEditingProject(true);
                }}
              />
              <MenuItem
                icon={project.archived_at ? ArchiveRestore : Archive}
                label={project.archived_at ? "Reativar projeto" : "Arquivar projeto"}
                disabled={!online}
                onClick={() => {
                  setMenuOpen(false);
                  const archived = !project.archived_at;
                  archive.mutate(
                    { id: project.id, archived },
                    {
                      onSuccess: () =>
                        toast({ title: archived ? "Projeto arquivado" : "Projeto reativado", tone: "success" }),
                      onError: (error) =>
                        toast({ title: "Não foi possível salvar", description: friendlyError(error), tone: "danger" }),
                    },
                  );
                }}
              />
              <MenuItem
                icon={Trash2}
                label="Excluir projeto"
                danger
                disabled={!online}
                onClick={() => {
                  setMenuOpen(false);
                  setDeleting(true);
                }}
              />
            </>
          ) : (
            <MenuItem
              icon={LogOut}
              label="Sair do projeto"
              danger
              disabled={!online}
              onClick={() => {
                setMenuOpen(false);
                setLeaving(true);
              }}
            />
          )}
        </ul>
        {!leads && (
          <p className="type-caption mt-3 mb-0 text-fg-2">
            Só quem coordena o projeto muda os dados dele, arquiva ou exclui.
          </p>
        )}
        {!online && <p className="type-caption mt-3 mb-0 text-fg-2">Para mudar o projeto, conecte-se à internet.</p>}
      </Sheet>

      <ConfirmDialog
        open={deleting}
        title="Excluir o projeto?"
        description={
          <>
            “{project.name}” sai do Lanima com as tarefas, as horas, os encontros e as fotos
            {alone ? "" : ", para toda a equipe"}. Os documentos continuam em Arquivos de quem os enviou.
          </>
        }
        confirmLabel="Excluir projeto"
        danger
        busy={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(project.id, {
            onSuccess: () => {
              setDeleting(false);
              chooseProject(null);
              toast({ title: "Projeto excluído", description: project.name });
            },
            onError: (error) =>
              toast({ title: "Não foi possível excluir", description: friendlyError(error), tone: "danger" }),
          })
        }
      />

      <ReportSheet
        open={reporting}
        onClose={() => setReporting(false)}
        mine={myEntries.reduce((sum, h) => sum + h.minutes, 0)}
        team={entries.reduce((sum, h) => sum + h.minutes, 0)}
        busy={exporting}
        onExport={(scope, how) => void exportReport(how, scope)}
      />

      <ConfirmDialog
        open={leaving}
        title="Sair do projeto?"
        description={
          <>
            Você deixa de ver “{project.name}”. As horas e fotos que registrou ficam no projeto, com o seu nome.
            {leads && heir ? ` ${heir.name || "Quem entrou primeiro"} passa a coordenar.` : ""}
          </>
        }
        confirmLabel="Sair do projeto"
        danger
        busy={leave.isPending}
        onClose={() => setLeaving(false)}
        onConfirm={() => {
          const name = project.name;
          leave
            .mutateAsync(project.id)
            .then(() => {
              setLeaving(false);
              chooseProject(null);
              setTab("quadro");
              toast({ title: "Você saiu do projeto", description: name });
            })
            .catch((error: unknown) =>
              toast({ title: "Não foi possível sair", description: teamError(error), tone: "danger" }),
            );
        }}
      />

      {formSheet}
    </>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger = false,
  disabled = false,
}: {
  icon: typeof Pencil;
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-semibold hover:bg-surface-alt disabled:opacity-50",
          danger ? "text-danger-text" : "text-fg",
        )}
      >
        <Icon aria-hidden size={20} strokeWidth={1.75} />
        {label}
      </button>
    </li>
  );
}

function ProjectSwitcher({
  open,
  onClose,
  projects,
  current,
  onNew,
  onJoined,
  online,
}: {
  open: boolean;
  onClose: () => void;
  projects: readonly ProjectRow[];
  current: string;
  onNew: () => void;
  /** Joined a team by its code: the switcher closes on its Equipe tab. */
  onJoined: () => void;
  online: boolean;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Seus projetos" size="s">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {sortProjects(projects).map((p) => {
          const selected = p.id === current;
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => {
                  chooseProject(p.id);
                  onClose();
                }}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-surface-alt",
                  selected && "bg-active",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold wrap-break-word text-fg">{p.name}</span>
                  <span className="text-xs text-fg-2">{projectCaption(p)}</span>
                </span>
                {selected && <Check aria-hidden size={18} strokeWidth={2} className="shrink-0 text-accent" />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-col gap-4 border-t border-line pt-3">
        <Button variant="secondary" icon={Plus} onClick={onNew} disabled={!online} className="self-start">
          Novo projeto
        </Button>
        <JoinProjectForm
          online={online}
          onJoined={(id) => {
            chooseProject(id);
            onJoined();
          }}
        />
      </div>
    </Sheet>
  );
}

function projectCaption(project: ProjectRow): string {
  if (project.archived_at) return "Arquivado";
  return project.due_date ? `Entrega em ${shortDay(project.due_date as IsoDate)}` : "Sem data de entrega";
}
