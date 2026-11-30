import { z } from "zod";
import { daysBetween, isIsoDate, type IsoDate } from "@/lib/dates/calendar";
import type { Database } from "@/lib/supabase/database.types";

/**
 * The extension project (section 7.8): a team's project with a board, hours, a schedule, photos
 * and documents. The rules here mirror the database's (supabase/migrations/
 * 20261128000001_extension.sql and 20261130000001_extension_team.sql), so a form says what's
 * wrong before anything is sent.
 */

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];
export type ProjectRow = Tables["extension_projects"]["Row"];
export type TaskRow = Tables["extension_tasks"]["Row"];
export type HoursRow = Tables["extension_hours"]["Row"];
export type EventRow = Tables["extension_events"]["Row"];
export type PhotoRow = Tables["extension_photos"]["Row"];
/** The generated types say every column of a function's table is set; a photo may not be. */
export type TeamPerson = Omit<Functions["extension_team"]["Returns"][number], "avatar_path"> & {
  avatar_path: string | null;
};
export type ProjectPreview = Functions["extension_project_preview"]["Returns"][number];
export type AssigneeRow = Pick<Tables["extension_task_assignees"]["Row"], "task_id" | "user_id" | "project_id">;

/** Each card's responsibles, as people of the team (one who left is no longer one). */
export function assigneesByTask<P extends Pick<TeamPerson, "user_id" | "is_member">>(
  rows: readonly AssigneeRow[],
  people: readonly P[],
): Map<string, P[]> {
  const byId = new Map(people.filter((p) => p.is_member).map((p) => [p.user_id, p]));
  const map = new Map<string, P[]>();
  for (const row of rows) {
    const person = byId.get(row.user_id);
    if (!person) continue;
    map.set(row.task_id, [...(map.get(row.task_id) ?? []), person]);
  }
  return map;
}

// ---------------------------------------------------------------------------------------------
// Team (20261130000001_extension_team.sql)
// ---------------------------------------------------------------------------------------------

export const MAX_TEAM = 10;

/** The link that invites to a project: /entrar/projeto/HIP-7Q3. */
export function projectInviteHref(code: string): string {
  return `/entrar/projeto/${encodeURIComponent(code)}`;
}

/** Whether she coordinates the project (its creator, or who took over). */
export function coordinates(project: Pick<ProjectRow, "user_id">, userId: string | undefined): boolean {
  return Boolean(userId) && project.user_id === userId;
}

/** The members, in the order they joined (who left something registered but left, not). */
export function teamMembers<T extends Pick<TeamPerson, "is_member">>(people: readonly T[]): T[] {
  return people.filter((p) => p.is_member);
}

/** "Equipe de 4", or nothing while it is one person. */
export function teamLabel(members: number): string | null {
  return members > 1 ? `Equipe de ${members}` : null;
}

/** Who takes over when the coordinator leaves: the member who joined first after her. */
export function nextCoordinator<T extends Pick<TeamPerson, "is_member" | "is_coordinator" | "name">>(
  people: readonly T[],
): T | null {
  return teamMembers(people).find((p) => !p.is_coordinator) ?? null;
}

/** A team error said plainly, else null (the usual message then). */
export function teamErrorMessage(code: string | undefined): string | null {
  if (code === "LQ023") return "Muitos códigos errados. Tente de novo daqui a uma hora.";
  if (code === "LQ024") return `Esta equipe já tem ${MAX_TEAM} pessoas, o máximo.`;
  if (code === "LQ025") return "Só quem está na equipe pode ser responsável.";
  if (code === "42501") return "Só quem coordena o projeto pode fazer isso.";
  return null;
}

// ---------------------------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------------------------

/** Projects in use first (newest first), then the archived ones. */
export function sortProjects<T extends Pick<ProjectRow, "archived_at" | "created_at">>(projects: readonly T[]): T[] {
  return [...projects].sort(
    (a, b) =>
      Number(a.archived_at !== null) - Number(b.archived_at !== null) || b.created_at.localeCompare(a.created_at),
  );
}

/** The project the screen opens: the one she chose last on this device, else the newest in use. */
export function pickProject<T extends Pick<ProjectRow, "id" | "archived_at" | "created_at">>(
  projects: readonly T[],
  chosenId: string | null,
): T | null {
  return projects.find((p) => p.id === chosenId) ?? sortProjects(projects)[0] ?? null;
}

const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "28 nov" */
export function shortDay(day: IsoDate): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

/** The date on a card: "Hoje", "Amanhã", "Ontem" or "28 nov"; late when it passed and isn't done. */
export function dueLabel(due: IsoDate, today: IsoDate, done: boolean): { text: string; late: boolean } {
  const n = daysBetween(today, due);
  const text = n === 0 ? "Hoje" : n === 1 ? "Amanhã" : n === -1 ? "Ontem" : shortDay(due);
  return { text, late: n < 0 && !done };
}

// ---------------------------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------------------------

export const TASK_STATUSES = ["a_fazer", "fazendo", "feito"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  a_fazer: "A fazer",
  fazendo: "Fazendo",
  feito: "Feito",
};

/** The label colors: the five pastels of the board (Extensao.html). */
export const LABEL_COLORS = ["amarelo", "rosa", "verde", "celeste", "lilas"] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];

/** Offered when she types a label; any other name works too. */
export const LABEL_SUGGESTIONS: { label: string; color: LabelColor }[] = [
  { label: "Material", color: "celeste" },
  { label: "Logística", color: "amarelo" },
  { label: "Ética", color: "lilas" },
  { label: "Campo", color: "verde" },
  { label: "Dados", color: "rosa" },
  { label: "Entrega", color: "lilas" },
];

/** The cards of each column, in their order. */
export function boardColumns<T extends Pick<TaskRow, "status" | "position" | "created_at">>(
  tasks: readonly T[],
): Record<TaskStatus, T[]> {
  const columns: Record<TaskStatus, T[]> = { a_fazer: [], fazendo: [], feito: [] };
  for (const task of tasks) {
    const status = (TASK_STATUSES as readonly string[]).includes(task.status) ? (task.status as TaskStatus) : "a_fazer";
    columns[status].push(task);
  }
  for (const status of TASK_STATUSES) {
    columns[status].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  }
  return columns;
}

// ---------------------------------------------------------------------------------------------
// Schedule
// ---------------------------------------------------------------------------------------------

export const EVENT_KINDS = ["reuniao", "visita", "acao", "entrega"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  reuniao: "Reunião",
  visita: "Visita",
  acao: "Ação",
  entrega: "Entrega",
};

export const EVENT_KIND_COLOR: Record<EventKind, LabelColor> = {
  reuniao: "celeste",
  visita: "amarelo",
  acao: "verde",
  entrega: "lilas",
};

/** The next event that hasn't ended (an event without end lasts until its start). */
export function nextEvent<T extends Pick<EventRow, "starts_at" | "ends_at">>(
  events: readonly T[],
  now: Date,
): T | null {
  const time = now.getTime();
  let best: T | null = null;
  for (const event of events) {
    const end = Date.parse(event.ends_at ?? event.starts_at);
    if (end < time) continue;
    if (!best || Date.parse(event.starts_at) < Date.parse(best.starts_at)) best = event;
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Hours
// ---------------------------------------------------------------------------------------------

/** "3h30", "1h", "45 min". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** "32h de 60h": whole hours done (rounded down), and the bar's share. */
export function hoursProgress(minutes: number, requiredHours: number) {
  const done = Math.floor(Math.max(0, minutes) / 60);
  const percent = requiredHours > 0 ? Math.min(100, Math.round((minutes / (requiredHours * 60)) * 100)) : 0;
  return { done, required: requiredHours, percent, complete: minutes >= requiredHours * 60 };
}

// ---------------------------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------------------------

const optionalDate = z.union([z.literal(""), z.string().refine(isIsoDate, { error: "Escolha uma data válida." })]);

export const projectFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Dê um nome para o projeto." })
    .max(200, { error: "Use até 200 caracteres." }),
  advisor: z.string().trim().max(120, { error: "Use até 120 caracteres." }),
  due_date: optionalDate,
  required_hours: z
    .number({ error: "Quantas horas o projeto exige?" })
    .int({ error: "Use horas inteiras." })
    .min(1, { error: "Pelo menos 1 hora." })
    .max(2000, { error: "No máximo 2.000 horas." }),
});
export type ProjectForm = z.infer<typeof projectFormSchema>;

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, { error: "Escreva a tarefa." }).max(300, { error: "Use até 300 caracteres." }),
  notes: z.string().max(2000, { error: "Use até 2.000 caracteres." }),
  status: z.enum(TASK_STATUSES),
  label: z.string().trim().max(40, { error: "Use até 40 caracteres." }),
  label_color: z.enum(LABEL_COLORS),
  due_date: optionalDate,
});
export type TaskForm = z.infer<typeof taskFormSchema>;

export const hoursFormSchema = z
  .object({
    worked_on: z.string().refine(isIsoDate, { error: "Escolha a data." }),
    hours: z.number().int().min(0, { error: "Use 0 ou mais." }).max(24, { error: "No máximo 24 horas." }),
    minutes: z.number().int().min(0, { error: "Use 0 ou mais." }).max(59, { error: "Use até 59 minutos." }),
    activity: z
      .string()
      .trim()
      .min(1, { error: "Conte o que foi feito." })
      .max(300, { error: "Use até 300 caracteres." }),
    task_id: z.uuid().nullable(),
  })
  .refine((v) => v.hours * 60 + v.minutes >= 1, { error: "Registre pelo menos 1 minuto.", path: ["minutes"] })
  .refine((v) => v.hours * 60 + v.minutes <= 1440, { error: "No máximo 24 horas por registro.", path: ["hours"] });
export type HoursForm = z.infer<typeof hoursFormSchema>;

export const eventFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, { error: "Dê um nome para o encontro." })
      .max(200, { error: "Use até 200 caracteres." }),
    kind: z.enum(EVENT_KINDS),
    starts_at: z.iso.datetime({ offset: true, error: "Escolha a data e a hora." }),
    ends_at: z.iso.datetime({ offset: true }).nullable(),
    place: z.string().trim().max(200, { error: "Use até 200 caracteres." }),
    notes: z.string().max(2000, { error: "Use até 2.000 caracteres." }),
  })
  .refine((v) => v.ends_at === null || Date.parse(v.ends_at) >= Date.parse(v.starts_at), {
    error: "O fim vem depois do começo.",
    path: ["ends_at"],
  });
export type EventForm = z.infer<typeof eventFormSchema>;

export const captionSchema = z.string().trim().max(300, { error: "Use até 300 caracteres." });

// ---------------------------------------------------------------------------------------------
// Times of the schedule: typed and shown in São Paulo's time, whatever the device's zone.
// ---------------------------------------------------------------------------------------------

const ZONE = "America/Sao_Paulo";
const zoneParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The day ("2026-11-28") and time ("16:30") of an instant in São Paulo. */
export function localParts(iso: string): { day: IsoDate; time: string } {
  const p = Object.fromEntries(zoneParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** The instant of a day and time in São Paulo (its offset that day, should it ever change again). */
export function zonedIso(day: IsoDate, time: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  // How São Paulo reads that instant tells its offset from UTC.
  const seen = localParts(new Date(guess).toISOString());
  const [sy, sm, sd] = seen.day.split("-").map(Number);
  const [sh, smin] = seen.time.split(":").map(Number);
  const offset = Date.UTC(sy, sm - 1, sd, sh, smin) - guess;
  return new Date(guess - offset).toISOString();
}

/** "16h", "16h30", "8h às 12h". */
export function eventTimeLabel(startsAt: string, endsAt: string | null): string {
  const label = (iso: string) => {
    const [h, m] = localParts(iso).time.split(":");
    return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
  };
  return endsAt ? `${label(startsAt)} às ${label(endsAt)}` : label(startsAt);
}

const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "sáb" for a day. */
export function weekdayShort(day: IsoDate): string {
  const [y, m, d] = day.split("-").map(Number);
  return WEEKDAYS_SHORT[new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay()];
}
