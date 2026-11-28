"use client";

import { liveQuery, type Subscription } from "dexie";
import { z } from "zod";
import { create } from "zustand";
import { isSignedIn, localDb, readLocal, writeLocal, type ExtensionOutboxRow } from "@/lib/db/local";
import { isIsoDate } from "@/lib/dates/calendar";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Hours registered in the field, offline (section 7.8): written on the device first, shown at once
 * with "na fila", and sent when there is network (OutboxWatcher). Each has its id from the device:
 * a send that the server took but whose answer was lost is sent again harmlessly.
 */

export const queuedHoursSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  task_id: z.uuid().nullable(),
  worked_on: z.string().refine(isIsoDate),
  minutes: z.number().int().min(1).max(1440),
  activity: z.string().trim().min(1).max(300),
});
export type QueuedHours = z.infer<typeof queuedHoursSchema>;

export interface QueuedItem {
  id: string;
  kind: "hours";
  hours: QueuedHours;
  createdAt: number;
}

function toItem(row: ExtensionOutboxRow): QueuedItem[] {
  if (row.kind !== "hours") return [];
  const hours = queuedHoursSchema.safeParse(row.row);
  return hours.success ? [{ id: row.id, kind: "hours", hours: hours.data, createdAt: row.createdAt }] : [];
}

/** What couldn't be written on the device (storage full or blocked): kept for this visit only. */
let unsaved: { userId: string; row: ExtensionOutboxRow }[] = [];
let stored: ExtensionOutboxRow[] = [];
let subscription: Subscription | undefined;

function merged(userId: string): QueuedItem[] {
  const own = unsaved.filter((u) => u.userId === userId).map((u) => u.row);
  return [...stored, ...own.filter((u) => !stored.some((s) => s.id === u.id))]
    .flatMap(toItem)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export const useOutbox = create<{ userId: string | null; items: QueuedItem[] }>(() => ({ userId: null, items: [] }));

/** Starts showing this user's queue (live: a registration in another tab shows here too). */
export function loadOutbox(userId: string) {
  if (useOutbox.getState().userId === userId) return;
  subscription?.unsubscribe();
  stored = [];
  useOutbox.setState({ userId, items: merged(userId) });
  const db = localDb();
  if (!db) return;
  subscription = liveQuery(() => db.extensionOutbox.where({ userId }).toArray()).subscribe({
    next: (rows) => {
      if (useOutbox.getState().userId !== userId) return;
      stored = rows;
      useOutbox.setState({ items: merged(userId) });
    },
    error: () => {},
  });
}

function refresh(userId: string) {
  if (useOutbox.getState().userId === userId) useOutbox.setState({ items: merged(userId) });
}

/** Puts hours in the queue; they show at once and are sent by the watcher. */
export async function queueHours(userId: string, hours: QueuedHours): Promise<void> {
  const row: ExtensionOutboxRow = { userId, id: hours.id, kind: "hours", row: hours, createdAt: Date.now() };
  const saved = await writeLocal(userId, (db) => db.extensionOutbox.put(row));
  if (saved) {
    if (!stored.some((s) => s.id === row.id)) stored = [...stored, row];
  } else {
    unsaved = [...unsaved, { userId, row }];
  }
  refresh(userId);
  notify(userId);
}

/** Takes something out of the queue (sent, refused, or she gave up on it). */
export async function unqueue(userId: string, id: string): Promise<void> {
  unsaved = unsaved.filter((u) => !(u.userId === userId && u.row.id === id));
  stored = stored.filter((s) => s.id !== id);
  await writeLocal(userId, (db) => db.extensionOutbox.delete([userId, id]));
  refresh(userId);
}

async function pending(userId: string): Promise<QueuedItem[]> {
  const rows = (await readLocal((db) => db.extensionOutbox.where({ userId }).toArray())) ?? [];
  const own = unsaved.filter((u) => u.userId === userId).map((u) => u.row);
  return [...rows, ...own.filter((u) => !rows.some((r) => r.id === u.id))]
    .flatMap(toItem)
    .sort((a, b) => a.createdAt - b.createdAt);
}

type Listener = (userId: string) => void;
const listeners = new Set<Listener>();
/** Something was queued: the watcher sends it. */
export function onQueued(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function notify(userId: string) {
  for (const listener of listeners) listener(userId);
}

/** Never waits forever for an answer: the next try would be stuck behind it. */
const SEND_TIMEOUT_MS = 15_000;

async function upload(item: QueuedItem): Promise<"ok" | "offline" | "refused"> {
  const result = await getSupabase()
    .from("extension_hours")
    // Sent before (the answer was lost): nothing to do.
    .upsert(item.hours, { onConflict: "id", ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(SEND_TIMEOUT_MS));
  if (!result.error) return "ok";
  // No answer at all, or the server failed: try again later. Anything else won't ever be taken
  // (the project or card was deleted meanwhile, a rule changed).
  if (result.status === 0 || result.status >= 500) return "offline";
  // The card was deleted meanwhile: the hours still count, without it.
  if (result.error.code === "23503" && item.hours.task_id) {
    const again = await upload({ ...item, hours: { ...item.hours, task_id: null } });
    return again;
  }
  console.error("[lanima] horas recusadas:", result.error.code, result.error.message);
  return "refused";
}

export interface SendResult {
  sent: number;
  refused: QueuedItem[];
  /** Stopped without network: the "online" event brings the next try. */
  offline: boolean;
}

let sending: Promise<SendResult> | undefined;
let queued: Promise<SendResult> | undefined;

/** Sends what is waiting, one at a time and in order. */
export function sendOutbox(userId: string): Promise<SendResult> {
  if (sending) {
    const again = () => {
      queued = undefined;
      return sendOutbox(userId);
    };
    return (queued ??= sending.then(again, again));
  }
  sending = run(userId).finally(() => (sending = undefined));
  return sending;
}

async function run(userId: string): Promise<SendResult> {
  const result: SendResult = { sent: 0, refused: [], offline: false };
  const tried = new Set<string>();
  for (;;) {
    // Read again every time: hours may be registered while others are sent.
    const item = (await pending(userId)).find((i) => !tried.has(i.id));
    if (!item || !isSignedIn(userId)) return result;
    tried.add(item.id);
    const outcome = await upload(item);
    if (outcome === "offline") return { ...result, offline: true };
    await unqueue(userId, item.id);
    if (outcome === "ok") result.sent += 1;
    else result.refused.push(item);
  }
}
