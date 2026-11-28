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

export async function projectsOf(account: TestAccount) {
  const { data, error } = await adminClient()
    .from("extension_projects")
    .select("id, name, advisor, due_date, required_hours, archived_at")
    .eq("user_id", account.id)
    .order("created_at");
  if (error) throw error;
  return data;
}
