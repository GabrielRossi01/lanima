import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { addDays, todayIn, type IsoDate } from "@/lib/dates/calendar";
import {
  byTopic,
  REVIEW_BELOW,
  type Answer,
  type GradableQuestion,
  type Response,
  type SelfAssessment,
} from "@/lib/study/grading";
import type { Database } from "@/lib/supabase/database.types";
import {
  ASSESSMENT_NOTICE_DAYS,
  assessmentsMessage,
  groupMessage,
  studyMessage,
  type PushMessage,
  type ReviewTopic,
  type UpcomingAssessment,
} from "./messages";

/**
 * The notification crons (Vercel Cron → app/api/cron/[turno]): who gets what at 8h and 20h, and
 * the sending (Web Push, VAPID). Runs with the service client; at most one of each kind a day.
 */

type Admin = SupabaseClient<Database>;

/** How long a push service keeps a notification for a device that is off: half a day. */
const TTL_SECONDS = 12 * 60 * 60;
/** "Para revisar" looks at the last 30 days, like Resumos e testes. */
const RECENT_DAYS = 30;
const PAGE = 1000;

function vapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  // Who sends (push services may write if something goes wrong): the app's address, which Vercel
  // gives the server; VAPID_SUBJECT overrides it.
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const subject = process.env.VAPID_SUBJECT || (production ? `https://${production}` : "http://localhost");
  if (!publicKey || !privateKey) {
    throw new Error(
      "Notificações sem chaves: defina NEXT_PUBLIC_VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY (veja o README).",
    );
  }
  return { publicKey, privateKey, subject };
}

/** Every row of a query, page by page (the API hands out at most 1000 at a time). */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

/** Ids in slices, so a long list fits in a request's address. */
function slices<T>(items: readonly T[], size = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

interface Subscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface Recipient {
  userId: string;
  subscriptions: Subscription[];
  study: boolean;
  assessments: boolean;
  group: boolean;
}

/** People with at least one device subscribed, and their choices. */
async function recipients(admin: Admin): Promise<Recipient[]> {
  const subs = await all((from, to) =>
    admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").order("id").range(from, to),
  );
  const byUser = new Map<string, Subscription[]>();
  for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const people: Recipient[] = [];
  for (const ids of slices([...byUser.keys()])) {
    const { data, error } = await admin
      .from("profiles")
      .select("id, notify_study, notify_assessments, notify_group")
      .in("id", ids);
    if (error) throw error;
    for (const p of data) {
      people.push({
        userId: p.id,
        subscriptions: byUser.get(p.id) ?? [],
        study: p.notify_study,
        assessments: p.notify_assessments,
        group: p.notify_group,
      });
    }
  }
  return people;
}

export interface CronReport {
  people: number;
  sent: Record<string, number>;
  devicesGone: number;
}

/** Sends a message to all her devices, once a day per kind. Subscriptions the push service dropped go. */
async function deliver(admin: Admin, person: Recipient, message: PushMessage, day: IsoDate, report: CronReport) {
  // Claimed first: a second run of the cron the same day finds it taken and sends nothing.
  const { data: claimed, error } = await admin
    .from("push_sent")
    .upsert(
      { user_id: person.userId, kind: message.kind, day, title: message.title },
      { onConflict: "user_id,kind,day", ignoreDuplicates: true },
    )
    .select("user_id");
  if (error) throw error;
  if (!claimed || claimed.length === 0) return;
  const keys = vapid();
  const payload = JSON.stringify({ title: message.title, body: message.body, url: message.url, tag: message.kind });
  for (const sub of person.subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload,
        {
          TTL: TTL_SECONDS,
          vapidDetails: keys,
        },
      );
      report.sent[message.kind] = (report.sent[message.kind] ?? 0) + 1;
    } catch (sendError) {
      const status = (sendError as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        // The device unsubscribed (or the app was removed): forget it.
        await admin.from("push_subscriptions").delete().eq("id", sub.id);
        report.devicesGone += 1;
      } else {
        console.error("[lanima] notificação não enviada:", status ?? sendError);
      }
    }
  }
}

/** Her assessments 3 days and 1 day away (not done), with the topics left in their subject. */
async function upcomingByUser(admin: Admin, userIds: string[], today: IsoDate) {
  const dates = ASSESSMENT_NOTICE_DAYS.map((d) => addDays(today, d));
  const byUser = new Map<string, UpcomingAssessment[]>();
  for (const ids of slices(userIds)) {
    const { data, error } = await admin
      .from("assessments")
      .select("user_id, title, subject_id, date, subjects(name)")
      .in("user_id", ids)
      .in("date", dates)
      .is("completed_at", null);
    if (error) throw error;
    const subjectIds = [...new Set(data.map((a) => a.subject_id).filter((id): id is string => id !== null))];
    const left = new Map<string, number>();
    for (const sids of slices(subjectIds)) {
      const topics = await all((from, to) =>
        admin
          .from("subject_topics")
          .select("subject_id")
          .in("subject_id", sids)
          .eq("done", false)
          .order("id")
          .range(from, to),
      );
      for (const t of topics) left.set(t.subject_id, (left.get(t.subject_id) ?? 0) + 1);
    }
    for (const a of data) {
      const subject = (a.subjects as { name: string } | null)?.name ?? null;
      byUser.set(a.user_id, [
        ...(byUser.get(a.user_id) ?? []),
        {
          title: a.title,
          subjectId: a.subject_id,
          subject,
          date: a.date,
          topicsLeft: a.subject_id ? (left.get(a.subject_id) ?? 0) : 0,
        },
      ]);
    }
  }
  return byUser;
}

/**
 * Her "Para revisar": topics under 60% in the latest attempt of each test of the last 30 days, as in
 * Resumos e testes. (Tests not finished stay on her device, so they are not counted here.)
 */
async function studyByUser(admin: Admin, userIds: string[], now: Date) {
  const since = `${addDays(todayIn(now), -RECENT_DAYS)}T00:00:00Z`;
  const result = new Map<string, ReviewTopic[]>();
  for (const ids of slices(userIds)) {
    const attempts = await all((from, to) =>
      admin
        .from("test_attempts")
        .select("id, user_id, test_id, finished_at, question_ids")
        .in("user_id", ids)
        .eq("completed", true)
        .gte("finished_at", since)
        .order("finished_at", { ascending: false })
        .order("id")
        .range(from, to),
    );
    const latest = new Map<string, (typeof attempts)[number]>();
    for (const a of attempts) {
      if (!latest.has(`${a.user_id}:${a.test_id}`)) latest.set(`${a.user_id}:${a.test_id}`, a);
    }
    const chosen = [...latest.values()];
    const answers = new Map<string, Record<string, Answer>>();
    for (const aids of slices(chosen.map((a) => a.id))) {
      const rows = await all((from, to) =>
        admin
          .from("attempt_answers")
          .select("attempt_id, question_id, response, self_assessment")
          .in("attempt_id", aids)
          .order("id")
          .range(from, to),
      );
      for (const r of rows) {
        answers.set(r.attempt_id, {
          ...(answers.get(r.attempt_id) ?? {}),
          [r.question_id]: {
            response: r.response as Response | null,
            selfAssessment: r.self_assessment as SelfAssessment | null,
          },
        });
      }
    }
    const questionIds = [...new Set(chosen.flatMap((a) => a.question_ids))];
    const questions = new Map<string, GradableQuestion & { subject_id: string | null }>();
    for (const qids of slices(questionIds)) {
      const { data, error } = await admin
        .from("questions")
        .select("id, type, difficulty, topic, options, answer, subject_id")
        .in("id", qids);
      if (error) throw error;
      for (const q of data) questions.set(q.id, q as GradableQuestion & { subject_id: string | null });
    }
    const subjectIds = [...new Set([...questions.values()].map((q) => q.subject_id).filter((s): s is string => !!s))];
    const subjectNames = new Map<string, string>();
    for (const sids of slices(subjectIds)) {
      const { data, error } = await admin.from("subjects").select("id, name").in("id", sids);
      if (error) throw error;
      for (const s of data) subjectNames.set(s.id, s.name);
    }

    for (const userId of ids) {
      const mine = chosen.filter((a) => a.user_id === userId);
      // Each answer of each attempt counts (the same question in two tests counts twice).
      const pairs = mine.flatMap((a) =>
        a.question_ids
          .map((qid, i) => ({
            question: questions.get(qid),
            answer: answers.get(a.id)?.[qid],
            key: `${qid}:${a.id}:${i}`,
          }))
          .filter((p) => p.question),
      );
      const stats = byTopic(
        pairs.map((p) => ({ ...p.question!, id: p.key })),
        Object.fromEntries(pairs.map((p) => [p.key, p.answer])),
      );
      const review = stats
        .filter((s) => s.pct < REVIEW_BELOW)
        .sort((a, b) => a.pct - b.pct)
        .map((s) => {
          const subjectId = pairs.find((p) => p.question!.topic === s.label)?.question!.subject_id ?? null;
          return { topic: s.label, subject: subjectId ? (subjectNames.get(subjectId) ?? null) : null };
        });
      result.set(userId, review);
    }
  }
  return result;
}

/** 8h: "Provas e entregas" and "Lembrete de estudo". */
export async function runMorning(admin: Admin, now = new Date()): Promise<CronReport> {
  const today = todayIn(now);
  const people = await recipients(admin);
  const report: CronReport = { people: people.length, sent: {}, devicesGone: 0 };
  const upcoming = await upcomingByUser(
    admin,
    people.filter((p) => p.assessments).map((p) => p.userId),
    today,
  );
  const study = await studyByUser(
    admin,
    people.filter((p) => p.study).map((p) => p.userId),
    now,
  );
  for (const person of people) {
    const assessments = person.assessments ? assessmentsMessage(today, upcoming.get(person.userId) ?? []) : null;
    if (assessments) await deliver(admin, person, assessments, today, report);
    const reminder = person.study ? studyMessage(study.get(person.userId) ?? []) : null;
    if (reminder) await deliver(admin, person, reminder, today, report);
  }
  return report;
}

/** 20h: "Atividade do grupo", when someone passed her in this week's ranking. */
export async function runEvening(admin: Admin, now = new Date()): Promise<CronReport> {
  const today = todayIn(now);
  const people = await recipients(admin);
  const report: CronReport = { people: people.length, sent: {}, devicesGone: 0 };
  // Runs for everyone in a group, also without notifications: it keeps the places up to date.
  const { data, error } = await admin.rpc("push_rank_overtakes");
  if (error) throw error;
  const byUser = new Map(people.map((p) => [p.userId, p]));
  for (const row of data) {
    const person = byUser.get(row.user_id);
    if (!person?.group) continue;
    await deliver(
      admin,
      person,
      groupMessage({ passer: row.passer, missing: row.missing, backTo: row.back_to }),
      today,
      report,
    );
  }
  return report;
}
