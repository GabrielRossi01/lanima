import type { Database } from "../../../lib/supabase/database.types";
import { adminClient, type TestAccount } from "./accounts";

type Tables = Database["public"]["Tables"];

/** A project made "on another device": straight on the server. */
export async function seedProject(
  account: TestAccount,
  row: Omit<Tables["extension_projects"]["Insert"], "user_id"> = { name: "Hipertensão na comunidade" },
) {
  const { data, error } = await adminClient()
    .from("extension_projects")
    .insert({ ...row, user_id: account.id })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function seedTasks(
  account: TestAccount,
  projectId: string,
  rows: Omit<Tables["extension_tasks"]["Insert"], "user_id" | "project_id">[],
) {
  // A batch insert sends every column of every row: a row without status would get null, not the default.
  const { data, error } = await adminClient()
    .from("extension_tasks")
    .insert(rows.map((r) => ({ status: "a_fazer", ...r, user_id: account.id, project_id: projectId })))
    .select();
  if (error) throw error;
  return data;
}

export async function seedHours(
  account: TestAccount,
  projectId: string,
  rows: Omit<Tables["extension_hours"]["Insert"], "user_id" | "project_id">[],
) {
  const { error } = await adminClient()
    .from("extension_hours")
    .insert(rows.map((r) => ({ ...r, user_id: account.id, project_id: projectId })));
  if (error) throw error;
}

export async function seedEvents(
  account: TestAccount,
  projectId: string,
  rows: Omit<Tables["extension_events"]["Insert"], "user_id" | "project_id">[],
) {
  const { error } = await adminClient()
    .from("extension_events")
    .insert(rows.map((r) => ({ ...r, user_id: account.id, project_id: projectId })));
  if (error) throw error;
}

/** The board as the server has it: title, column and place (by position). */
export async function serverBoard(projectId: string) {
  const { data, error } = await adminClient()
    .from("extension_tasks")
    .select("title, status, done_at, label, label_color, due_date")
    .eq("project_id", projectId)
    .order("status")
    .order("position");
  if (error) throw error;
  return data;
}

export async function serverHours(projectId: string) {
  const { data, error } = await adminClient()
    .from("extension_hours")
    .select("id, task_id, worked_on, minutes, activity")
    .eq("project_id", projectId)
    .order("worked_on");
  if (error) throw error;
  return data;
}

export async function serverEvents(projectId: string) {
  const { data, error } = await adminClient()
    .from("extension_events")
    .select("title, kind, starts_at, ends_at, place")
    .eq("project_id", projectId)
    .order("starts_at");
  if (error) throw error;
  return data;
}

export async function serverPhotos(projectId: string) {
  const { data, error } = await adminClient()
    .from("extension_photos")
    .select("id, caption, mime_type, size_bytes, storage_path, uploaded_at")
    .eq("project_id", projectId)
    .order("taken_at");
  if (error) throw error;
  return data;
}

/** The names of the files in the account's folder of the "extension" bucket. */
export async function storedPhotos(account: TestAccount) {
  const { data, error } = await adminClient().storage.from("extension").list(account.id);
  if (error) throw error;
  return data.map((f) => f.name);
}

export async function projectFiles(projectId: string) {
  const { data, error } = await adminClient().from("files").select("name").eq("extension_project_id", projectId);
  if (error) throw error;
  return data.map((f) => f.name);
}

export async function projectsOf(account: TestAccount) {
  const { data, error } = await adminClient()
    .from("extension_projects")
    .select("id, name, advisor, due_date, required_hours, archived_at")
    .eq("user_id", account.id)
    .order("created_at");
  if (error) throw error;
  return data;
}

/** People joining the project's team "on their devices", a second apart (who is oldest is known). */
export async function seedTeam(projectId: string, members: readonly TestAccount[]) {
  const start = Date.now();
  const { error } = await adminClient()
    .from("extension_members")
    .insert(
      members.map((m, i) => ({
        project_id: projectId,
        user_id: m.id,
        joined_at: new Date(start + (i + 1) * 1000).toISOString(),
      })),
    );
  if (error) throw error;
}

/** Who is in the team, oldest first, and who coordinates. */
export async function teamOf(projectId: string) {
  const [{ data: members, error }, { data: project, error: projectError }] = await Promise.all([
    adminClient().from("extension_members").select("user_id").eq("project_id", projectId).order("joined_at"),
    adminClient().from("extension_projects").select("user_id, invite_code").eq("id", projectId).maybeSingle(),
  ]);
  if (error) throw error;
  if (projectError) throw projectError;
  return {
    members: members.map((m) => m.user_id),
    coordinator: project?.user_id ?? null,
    code: project?.invite_code ?? null,
  };
}

/** The responsibles of a card, set "on another device" (the database ties them to the card's project). */
export async function seedAssignees(projectId: string, taskId: string, people: readonly TestAccount[]) {
  const { error } = await adminClient()
    .from("extension_task_assignees")
    .insert(people.map((p) => ({ task_id: taskId, user_id: p.id, project_id: projectId })));
  if (error) throw error;
}

export async function assigneesOf(taskId: string) {
  const { data, error } = await adminClient().from("extension_task_assignees").select("user_id").eq("task_id", taskId);
  if (error) throw error;
  return data.map((a) => a.user_id).sort();
}

/** A 1×1 PNG: the smallest photo the gallery takes. */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** A photo sent "from another device": registered, stored and marked as uploaded. */
export async function seedPhoto(account: TestAccount, projectId: string, caption: string) {
  const id = crypto.randomUUID();
  const storage_path = `${account.id}/${id}`;
  const { error } = await adminClient().from("extension_photos").insert({
    id,
    user_id: account.id,
    project_id: projectId,
    mime_type: "image/png",
    size_bytes: PIXEL.length,
    storage_path,
    caption,
  });
  if (error) throw error;
  const stored = await adminClient()
    .storage.from("extension")
    .upload(storage_path, PIXEL, { contentType: "image/png" });
  if (stored.error) throw stored.error;
  const done = await adminClient()
    .from("extension_photos")
    .update({ uploaded_at: new Date().toISOString() })
    .eq("id", id);
  if (done.error) throw done.error;
  return id;
}

/** A small PDF in someone's Arquivos, tied (or not) to a project. */
export async function seedFile(account: TestAccount, name: string, projectId: string | null) {
  const id = crypto.randomUUID();
  const storage_path = `${account.id}/${id}`;
  const bytes = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  const stored = await adminClient()
    .storage.from("files")
    .upload(storage_path, bytes, { contentType: "application/pdf" });
  if (stored.error) throw stored.error;
  const { error } = await adminClient()
    .from("files")
    .insert({
      id,
      user_id: account.id,
      name,
      kind: "pdf",
      mime_type: "application/pdf",
      size_bytes: bytes.length,
      storage_path,
      sha256: id.replace(/-/g, "").padEnd(64, "0"),
      extension_project_id: projectId,
      uploaded_at: new Date().toISOString(),
    });
  if (error) throw error;
  return id;
}

/** Moves a card "on another device". */
export async function moveTask(taskId: string, status: "a_fazer" | "fazendo" | "feito") {
  const { error } = await adminClient().from("extension_tasks").update({ status, position: 99 }).eq("id", taskId);
  if (error) throw error;
}
