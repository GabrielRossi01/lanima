"use client";

import { liveQuery, type Subscription } from "dexie";
import { z } from "zod";
import { create } from "zustand";
import { isSignedIn, localDb, readLocal, writeLocal, type ExtensionOutboxRow } from "@/lib/db/local";
import { isIsoDate } from "@/lib/dates/calendar";
import { QUOTA_ERROR } from "@/lib/files/files";
import { getSupabase } from "@/lib/supabase/client";

/**
 * What the extension project makes in the field, offline (section 7.8): hours and photos. Written on
 * the device first, shown at once with "na fila", and sent when there is network
 * (ExtensionOutboxWatcher). Each has its id from the device: a send that the server took but whose
 * answer was lost is sent again harmlessly.
 */

export const PHOTOS_BUCKET = "extension";

export const queuedHoursSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  task_id: z.uuid().nullable(),
  worked_on: z.string().refine(isIsoDate),
  minutes: z.number().int().min(1).max(1440),
  activity: z.string().trim().min(1).max(300),
});
export type QueuedHours = z.infer<typeof queuedHoursSchema>;

export const queuedPhotoSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  mime_type: z.enum(["image/webp", "image/jpeg", "image/png"]),
  size_bytes: z.number().int().min(1).max(5_242_880),
  storage_path: z.string().min(1),
  caption: z.string().trim().min(1).max(300).nullable(),
  taken_at: z.iso.datetime({ offset: true }),
});
export type QueuedPhoto = z.infer<typeof queuedPhotoSchema>;

export type QueuedItem =
  | { id: string; kind: "hours"; hours: QueuedHours; createdAt: number }
  | { id: string; kind: "photo"; photo: QueuedPhoto; blob: Blob; createdAt: number };

function toItem(row: ExtensionOutboxRow): QueuedItem[] {
  if (row.kind === "hours") {
    const hours = queuedHoursSchema.safeParse(row.row);
    return hours.success ? [{ id: row.id, kind: "hours", hours: hours.data, createdAt: row.createdAt }] : [];
  }
  const photo = queuedPhotoSchema.safeParse(row.row);
  return photo.success && row.blob instanceof Blob
    ? [{ id: row.id, kind: "photo", photo: photo.data, blob: row.blob, createdAt: row.createdAt }]
    : [];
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

/** Starts showing this user's queue (live: something queued in another tab shows here too). */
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

async function queue(userId: string, row: ExtensionOutboxRow): Promise<void> {
  const saved = await writeLocal(userId, (db) => db.extensionOutbox.put(row));
  if (saved) {
    if (!stored.some((s) => s.id === row.id)) stored = [...stored, row];
  } else {
    unsaved = [...unsaved, { userId, row }];
  }
  refresh(userId);
  notify(userId);
}

/** Puts hours in the queue; they show at once and are sent by the watcher. */
export function queueHours(userId: string, hours: QueuedHours): Promise<void> {
  return queue(userId, { userId, id: hours.id, kind: "hours", row: hours, createdAt: Date.now() });
}

/** Puts a compressed photo in the queue, with its file. */
export function queuePhoto(userId: string, photo: QueuedPhoto, blob: Blob): Promise<void> {
  return queue(userId, { userId, id: photo.id, kind: "photo", row: photo, blob, createdAt: Date.now() });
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

/** Keeps a photo's file on the device: the gallery shows it offline. */
export async function keepPhoto(userId: string, id: string, projectId: string, blob: Blob): Promise<void> {
  await writeLocal(userId, (db) => db.extensionPhotos.put({ userId, id, projectId, blob }));
}

/** Never waits forever for an answer: the next try would be stuck behind it. */
const SEND_TIMEOUT_MS = 15_000;
/** A photo is bigger: more time on a slow network. */
const PHOTO_TIMEOUT_MS = 60_000;

type Outcome = "ok" | "offline" | "refused" | "quota";

/** No answer at all, or the server failed: try again later. */
const retryable = (status: number) => status === 0 || status >= 500;

async function sendHours(hours: QueuedHours): Promise<Outcome> {
  const result = await getSupabase()
    .from("extension_hours")
    // Sent before (the answer was lost): nothing to do.
    .upsert(hours, { onConflict: "id", ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(SEND_TIMEOUT_MS));
  if (!result.error) return "ok";
  if (retryable(result.status)) return "offline";
  // The card was deleted meanwhile: the hours still count, without it. (Since the team, a card that
  // is gone fails the team's policy, 42501, before its key: the same try without it tells them apart.)
  if ((result.error.code === "23503" || result.error.code === "42501") && hours.task_id) {
    return sendHours({ ...hours, task_id: null });
  }
  // 42501 without a card: she is no longer in the project's team (or it was deleted). Refused, never
  // retried, so it doesn't stay stuck in the queue.
  console.error("[lanima] horas recusadas:", result.error.code, result.error.message);
  return "refused";
}

async function sendPhoto(userId: string, photo: QueuedPhoto, blob: Blob): Promise<Outcome> {
  const supabase = getSupabase();
  // Registered first: its size counts in the 250 MB, and only then the file may go up.
  const row = await supabase
    .from("extension_photos")
    .upsert(photo, { onConflict: "id", ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(SEND_TIMEOUT_MS));
  if (row.error) {
    if (row.error.code === QUOTA_ERROR) return "quota";
    if (retryable(row.status)) return "offline";
    console.error("[lanima] foto recusada:", row.error.code, row.error.message);
    return "refused";
  }
  const stored = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(photo.storage_path, blob, { contentType: photo.mime_type, upsert: false });
  // Already there: the last send stored it and its answer was lost.
  const alreadyThere = stored.error && /exist|duplicate/i.test(stored.error.message);
  if (stored.error && !alreadyThere) return "offline";
  const done = await supabase
    .from("extension_photos")
    .update({ uploaded_at: new Date().toISOString() })
    .eq("id", photo.id)
    .abortSignal(AbortSignal.timeout(PHOTO_TIMEOUT_MS));
  if (done.error) return retryable(done.status) ? "offline" : "refused";
  await keepPhoto(userId, photo.id, photo.project_id, blob);
  return "ok";
}

export interface SendResult {
  sent: number;
  refused: QueuedItem[];
  /** Stopped without network: the "online" event brings the next try. */
  offline: boolean;
  /** A photo didn't fit in the 250 MB: it stays here until there is space. */
  quotaFull: boolean;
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
  const result: SendResult = { sent: 0, refused: [], offline: false, quotaFull: false };
  const tried = new Set<string>();
  for (;;) {
    // Read again every time: more may be queued while others are sent.
    const item = (await pending(userId)).find((i) => !tried.has(i.id));
    if (!item || !isSignedIn(userId)) return result;
    tried.add(item.id);
    let outcome: Outcome;
    try {
      outcome = item.kind === "hours" ? await sendHours(item.hours) : await sendPhoto(userId, item.photo, item.blob);
    } catch {
      // A timeout or a dropped connection.
      outcome = "offline";
    }
    if (outcome === "offline") return { ...result, offline: true };
    if (outcome === "quota") {
      // The other photos wouldn't fit either; hours still go.
      result.quotaFull = true;
      continue;
    }
    await unqueue(userId, item.id);
    if (outcome === "ok") result.sent += 1;
    else result.refused.push(item);
  }
}
