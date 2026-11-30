"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-provider";
import { readLocal, writeLocal } from "@/lib/db/local";
import {
  type AssigneeRow,
  type EventKind,
  type EventRow,
  type HoursRow,
  type PhotoRow,
  type ProjectForm,
  type ProjectPreview,
  type ProjectRow,
  type TaskForm,
  type TaskRow,
  type TaskStatus,
  type TeamPerson,
  teamErrorMessage,
} from "@/lib/extension/model";
import { useOneRead } from "@/lib/hooks/use-one-read";
import type { Database } from "@/lib/supabase/database.types";

type AssigneeInsert = Database["public"]["Tables"]["extension_task_assignees"]["Insert"];
import { getSupabase } from "@/lib/supabase/client";
import { DataError, friendlyError } from "@/lib/supabase/errors";
import { keepPhoto, PHOTOS_BUCKET } from "./outbox";

/**
 * The extension project's data. Small tables, loaded whole and kept in the persisted cache, so the
 * screen opens offline (section 6). The keys carry the user id second (auth-provider drops the
 * others on sign-out).
 */

export const projectsKey = (userId: string | undefined) => ["extension-projects", userId] as const;
export const tasksKey = (userId: string | undefined) => ["extension-tasks", userId] as const;
export const hoursKey = (userId: string | undefined) => ["extension-hours", userId] as const;
export const eventsKey = (userId: string | undefined) => ["extension-events", userId] as const;
export const photosKey = (userId: string | undefined) => ["extension-photos", userId] as const;
export const teamKey = (userId: string | undefined, projectId: string) =>
  ["extension-team", userId, projectId] as const;
export const assigneesKey = (userId: string | undefined) => ["extension-assignees", userId] as const;
/** A photo's file as an object URL (not persisted: it lives in the device's photo store). */
const photoFileKey = (userId: string | undefined, id: string) => ["extension-photo-file", userId, id] as const;

function check<T>(result: {
  data: T | null;
  error: { message: string; code?: string } | null;
  status: number;
}): NonNullable<T> {
  if (result.error) throw new DataError(result.error.message, { status: result.status, code: result.error.code });
  return result.data as NonNullable<T>;
}

function useUserId() {
  return useAuth().user?.id;
}

function requireUser(userId: string | undefined): string {
  if (!userId) throw new Error("Entre na sua conta para salvar.");
  return userId;
}

// ---------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------

export function useProjects() {
  const userId = useUserId();
  return useQuery({
    queryKey: projectsKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => check(await getSupabase().from("extension_projects").select("*").order("created_at")),
  });
}

export function useTasks() {
  const userId = useUserId();
  return useQuery({
    queryKey: tasksKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => check(await getSupabase().from("extension_tasks").select("*")),
  });
}

export function useHours() {
  const userId = useUserId();
  return useQuery({
    queryKey: hoursKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<HoursRow[]> =>
      check(await getSupabase().from("extension_hours").select("*").order("worked_on", { ascending: false })),
  });
}

export function useEvents() {
  const userId = useUserId();
  return useQuery({
    queryKey: eventsKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<EventRow[]> =>
      check(await getSupabase().from("extension_events").select("*").order("starts_at")),
  });
}

// ---------------------------------------------------------------------------------------------
// Optimistic helper: write the cache first, roll back if the server refuses, then refetch.
// ---------------------------------------------------------------------------------------------

function useOptimistic<TVars, TItem>(
  key: QueryKey,
  apply: (list: TItem[], vars: TVars) => TItem[],
  mutationFn: (vars: TVars) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onMutate: async (vars: TVars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<TItem[]>(key);
      if (previous) queryClient.setQueryData<TItem[]>(key, apply(previous, vars));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

// ---------------------------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------------------------

/** Creates (without id) or updates a project; returns it. */
export function useSaveProject() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, form }: { id?: string; form: ProjectForm }): Promise<ProjectRow> => {
      requireUser(userId);
      const row = {
        name: form.name,
        advisor: form.advisor || null,
        due_date: form.due_date || null,
        required_hours: form.required_hours,
      };
      const table = getSupabase().from("extension_projects");
      return id
        ? check(await table.update(row).eq("id", id).select().single())
        : check(await table.insert(row).select().single());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey(userId) }),
  });
}

export function useArchiveProject() {
  const userId = useUserId();
  return useOptimistic<{ id: string; archived: boolean }, ProjectRow>(
    projectsKey(userId),
    (list, { id, archived }) =>
      list.map((p) => (p.id === id ? { ...p, archived_at: archived ? new Date().toISOString() : null } : p)),
    async ({ id, archived }) =>
      check(
        await getSupabase()
          .from("extension_projects")
          .update({ archived_at: archived ? new Date().toISOString() : null })
          .eq("id", id),
      ),
  );
}

/** Deletes a project with its board, hours, schedule and photos; its documents stay in Arquivos. */
export function useDeleteProject() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = getSupabase();
      // The photos' files go too (the team's, in each author's folder): first, because what lets the
      // coordinator remove them is their rows, which leave with the project.
      const photos = check(await supabase.from("extension_photos").select("id, storage_path").eq("project_id", id));
      if (photos.length > 0) await supabase.storage.from(PHOTOS_BUCKET).remove(photos.map((p) => p.storage_path));
      check(await supabase.from("extension_projects").delete().eq("id", id));
      if (userId) await writeLocal(userId, (db) => db.extensionPhotos.where({ userId, projectId: id }).delete());
    },
    onSuccess: () =>
      Promise.all(
        [
          projectsKey(userId),
          tasksKey(userId),
          hoursKey(userId),
          eventsKey(userId),
          photosKey(userId),
          ["files", userId],
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

// ---------------------------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------------------------

function taskRow(form: TaskForm) {
  const label = form.label.trim();
  return {
    title: form.title,
    notes: form.notes.trim() || null,
    status: form.status,
    label: label || null,
    label_color: label ? form.label_color : null,
    due_date: form.due_date || null,
  };
}

/** A new card goes to the end of its column. */
export function useCreateTask() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, form }: { projectId: string; form: TaskForm }): Promise<TaskRow> => {
      requireUser(userId);
      const column = (queryClient.getQueryData<TaskRow[]>(tasksKey(userId)) ?? []).filter(
        (t) => t.project_id === projectId && t.status === form.status,
      );
      const position = Math.max(0, ...column.map((t) => t.position)) + 1;
      return check(
        await getSupabase()
          .from("extension_tasks")
          .insert({ ...taskRow(form), project_id: projectId, position })
          .select()
          .single(),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey(userId) }),
  });
}

/** Saves a card; moved to another column here, it goes to the end of that column. */
export function useUpdateTask() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, form }: { id: string; form: TaskForm }) => {
      const tasks = queryClient.getQueryData<TaskRow[]>(tasksKey(userId)) ?? [];
      const current = tasks.find((t) => t.id === id);
      const moved = current && current.status !== form.status;
      const position = moved
        ? Math.max(
            0,
            ...tasks
              .filter((t) => t.project_id === current.project_id && t.status === form.status)
              .map((t) => t.position),
          ) + 1
        : undefined;
      return check(
        await getSupabase()
          .from("extension_tasks")
          .update({ ...taskRow(form), ...(position === undefined ? {} : { position }) })
          .eq("id", id),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tasksKey(userId) }),
  });
}

/** Drag and drop: the card's column and its place there (only this row is written). */
export function useMoveTask() {
  const userId = useUserId();
  return useOptimistic<{ id: string; status: TaskStatus; position: number }, TaskRow>(
    tasksKey(userId),
    (list, { id, status, position }) =>
      list.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              position,
              done_at: status === "feito" ? (t.status === "feito" ? t.done_at : new Date().toISOString()) : null,
            }
          : t,
      ),
    async ({ id, status, position }) =>
      check(await getSupabase().from("extension_tasks").update({ status, position }).eq("id", id)),
  );
}

/** Who is responsible for each card, in every project of hers. */
export function useAssignees() {
  const userId = useUserId();
  return useQuery({
    queryKey: assigneesKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<AssigneeRow[]> =>
      check(await getSupabase().from("extension_task_assignees").select("task_id, user_id, project_id")),
  });
}

/** A card's responsibles become `next` (only the difference is written). */
export function useSetAssignees() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, next }: { taskId: string; next: readonly string[] }) => {
      const current = (queryClient.getQueryData<AssigneeRow[]>(assigneesKey(userId)) ?? [])
        .filter((a) => a.task_id === taskId)
        .map((a) => a.user_id);
      const added = next.filter((id) => !current.includes(id));
      const removed = current.filter((id) => !next.includes(id));
      const table = () => getSupabase().from("extension_task_assignees");
      if (removed.length > 0) check(await table().delete().eq("task_id", taskId).in("user_id", removed));
      if (added.length > 0) {
        // project_id is set by the database from the card (extension_task_assignees_check) and the
        // app may not send it; the generated types can't know a trigger fills it.
        const rows = added.map((user_id) => ({ task_id: taskId, user_id }));
        check(await table().insert(rows as AssigneeInsert[]));
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: assigneesKey(userId) }),
  });
}

export function useDeleteTask() {
  const userId = useUserId();
  return useOptimistic<string, TaskRow>(
    tasksKey(userId),
    (list, id) => list.filter((t) => t.id !== id),
    async (id) => check(await getSupabase().from("extension_tasks").delete().eq("id", id)),
  );
}

// ---------------------------------------------------------------------------------------------
// Hours (registering goes through the device's queue: outbox.ts)
// ---------------------------------------------------------------------------------------------

export function useDeleteHours() {
  const userId = useUserId();
  return useOptimistic<string, HoursRow>(
    hoursKey(userId),
    (list, id) => list.filter((h) => h.id !== id),
    async (id) => check(await getSupabase().from("extension_hours").delete().eq("id", id)),
  );
}

// ---------------------------------------------------------------------------------------------
// Schedule
// ---------------------------------------------------------------------------------------------

export interface EventInput {
  title: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string | null;
  place: string;
  notes: string;
}

export function useSaveEvent() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, projectId, input }: { id?: string; projectId: string; input: EventInput }) => {
      requireUser(userId);
      const row = {
        title: input.title,
        kind: input.kind,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        place: input.place.trim() || null,
        notes: input.notes.trim() || null,
      };
      const table = getSupabase().from("extension_events");
      return id
        ? check(await table.update(row).eq("id", id).select().single())
        : check(
            await table
              .insert({ ...row, project_id: projectId })
              .select()
              .single(),
          );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: eventsKey(userId) }),
  });
}

export function useDeleteEvent() {
  const userId = useUserId();
  return useOptimistic<string, EventRow>(
    eventsKey(userId),
    (list, id) => list.filter((e) => e.id !== id),
    async (id) => check(await getSupabase().from("extension_events").delete().eq("id", id)),
  );
}

// ---------------------------------------------------------------------------------------------
// Gallery (sending goes through the device's queue: outbox.ts)
// ---------------------------------------------------------------------------------------------

/** The photos on the server whose file finished going up. */
export function usePhotos() {
  const userId = useUserId();
  return useQuery({
    queryKey: photosKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<PhotoRow[]> =>
      check(
        await getSupabase()
          .from("extension_photos")
          .select("*")
          .not("uploaded_at", "is", null)
          .order("taken_at", { ascending: false }),
      ),
  });
}

/**
 * A photo's file: from the device, or downloaded once and kept there (the gallery opens offline).
 * Null offline when it was never seen on this device.
 */
export function usePhotoFile(photo: Pick<PhotoRow, "id" | "project_id" | "storage_path"> | null) {
  const userId = useUserId();
  return useQuery({
    queryKey: photoFileKey(userId, photo?.id ?? ""),
    enabled: Boolean(userId && photo),
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const local = await readLocal((db) => db.extensionPhotos.get([userId!, photo!.id]));
      if (local?.blob instanceof Blob) return URL.createObjectURL(local.blob);
      if (!navigator.onLine) return null;
      const { data, error } = await getSupabase().storage.from(PHOTOS_BUCKET).download(photo!.storage_path);
      if (error || !data) return null;
      await keepPhoto(userId!, photo!.id, photo!.project_id, data);
      return URL.createObjectURL(data);
    },
  });
}

export function useSaveCaption() {
  const userId = useUserId();
  return useOptimistic<{ id: string; caption: string | null }, PhotoRow>(
    photosKey(userId),
    (list, { id, caption }) => list.map((p) => (p.id === id ? { ...p, caption } : p)),
    async ({ id, caption }) => check(await getSupabase().from("extension_photos").update({ caption }).eq("id", id)),
  );
}

/** Deletes a photo: its row (freeing its place in the 250 MB), its file, and the device's copy. */
export function useDeletePhoto() {
  const userId = useUserId();
  return useOptimistic<Pick<PhotoRow, "id" | "storage_path">, PhotoRow>(
    photosKey(userId),
    (list, { id }) => list.filter((p) => p.id !== id),
    async ({ id, storage_path }) => {
      check(await getSupabase().from("extension_photos").delete().eq("id", id));
      // The row is what counts; a file left behind is only space on the server.
      await getSupabase().storage.from(PHOTOS_BUCKET).remove([storage_path]);
      if (userId) await writeLocal(userId, (db) => db.extensionPhotos.delete([userId, id]));
    },
  );
}

// ---------------------------------------------------------------------------------------------
// Team: joining by code, leaving, the coordinator's actions
// ---------------------------------------------------------------------------------------------

/** A team error said plainly (full, wrong codes, not the coordinator), else the usual one. */
export function teamError(error: unknown): string {
  const code = error instanceof DataError ? error.code : undefined;
  return teamErrorMessage(code) ?? friendlyError(error);
}

/** The people of a project: members (in the order they joined) and who left something there. */
export function useTeam(projectId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: teamKey(userId, projectId ?? ""),
    enabled: Boolean(userId && projectId),
    queryFn: async (): Promise<TeamPerson[]> =>
      check(await getSupabase().rpc("extension_team", { p_project: projectId! })),
  });
}

/** The project of a code (null: none), signed out too; initials only when signed in. */
export async function fetchProjectPreview(code: string): Promise<ProjectPreview | null> {
  return check(await getSupabase().rpc("extension_project_preview", { p_code: code }))[0] ?? null;
}

/** The invite page's project, read once outside the query cache (see useOneRead). */
export function useProjectPreview(code: string, ready: boolean, signedIn: boolean, attempt: number) {
  return useOneRead(`${code}|${signedIn}|${attempt}`, ready, () => fetchProjectPreview(code));
}

/** Everything of the extension, read again (another project came in or went away). */
function useRefreshExtension() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith("extension-") && q.queryKey[1] === userId,
    });
}

/** Joins the project of a code; returns its id, or null when no project has it. */
export function useJoinProject() {
  const refresh = useRefreshExtension();
  return useMutation({
    mutationFn: async (code: string): Promise<string | null> =>
      check(await getSupabase().rpc("join_extension_project", { p_code: code })),
    onSuccess: (id) => (id ? refresh() : undefined),
  });
}

export function useLeaveProject() {
  const userId = useUserId();
  const refresh = useRefreshExtension();
  return useMutation({
    mutationFn: async (projectId: string) => {
      check(await getSupabase().rpc("leave_extension_project", { p_project: projectId }));
      // The photos of the project kept on this device are not hers to keep.
      if (userId) await writeLocal(userId, (db) => db.extensionPhotos.where({ userId, projectId }).delete());
    },
    onSuccess: () => refresh(),
  });
}

export function useRemoveTeamMember() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, memberId }: { projectId: string; memberId: string }) =>
      check(await getSupabase().rpc("remove_extension_member", { p_project: projectId, p_user: memberId })),
    onSuccess: (_data, { projectId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: teamKey(userId, projectId) }),
        queryClient.invalidateQueries({ queryKey: tasksKey(userId) }),
      ]),
  });
}

/** A new code: the old one (and its link) stops working. */
export function useRenewProjectCode() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string): Promise<string> =>
      check(await getSupabase().rpc("renew_extension_code", { p_project: projectId })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectsKey(userId) }),
  });
}

// ---------------------------------------------------------------------------------------------
// Documents: files of Arquivos tied to the project
// ---------------------------------------------------------------------------------------------

export const teamDocumentsKey = (userId: string | undefined, projectId: string) =>
  ["extension-documents", userId, projectId] as const;

export interface TeamDocument {
  id: string;
  name: string;
  kind: string;
  size_bytes: number;
  storage_path: string;
  user_id: string;
  created_at: string;
}

/**
 * The files the rest of the team tied to the project: read only (they are in their owners'
 * Arquivos and space). Hers come from Arquivos itself (useFiles).
 */
export function useTeamDocuments(projectId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: teamDocumentsKey(userId, projectId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<TeamDocument[]> =>
      check(
        await getSupabase()
          .from("files")
          .select("id, name, kind, size_bytes, storage_path, user_id, created_at")
          .eq("extension_project_id", projectId)
          .neq("user_id", userId!)
          .not("uploaded_at", "is", null)
          .order("created_at", { ascending: false }),
      ),
  });
}

/** Ties files to the project (or unties them, with null). They stay in Arquivos either way. */
export function useLinkFiles() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, projectId }: { ids: string[]; projectId: string | null }) =>
      check(await getSupabase().from("files").update({ extension_project_id: projectId }).in("id", ids)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["files", userId] }),
  });
}
