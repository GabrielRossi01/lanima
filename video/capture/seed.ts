import type { Page } from "@playwright/test";
import {
  adminClient,
  createAccount,
  signIn,
  type TestAccount,
} from "../../tests/e2e/helpers/accounts";
import {
  classmate,
  seedFocus,
  seedGroup,
} from "../../tests/e2e/helpers/groups";
import { seedNotebook } from "../../tests/e2e/helpers/notebook";
import { seedFinishedAttempt } from "../../tests/e2e/helpers/study";
import { DATA, type Lang } from "./data";

/**
 * A fresh demonstration account for each capture, on the LOCAL Supabase only (the E2E helpers
 * refuse anything else): Maria, her subjects, assessments, goals, a ready summary, a quiz, a
 * notebook and a group with five classmates. Nothing real.
 */

const day = (inDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + inDays);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
};

export interface Demo {
  account: TestAccount;
  subjects: Record<string, string>;
  summaryId: string;
  testId: string;
  notebookPageId: string;
}

async function check<T>(
  promise: PromiseLike<{ data: T; error: unknown }>,
): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

export async function seedDemo(lang: Lang): Promise<Demo> {
  const data = DATA[lang];
  const admin = adminClient();
  const account = await createAccount({
    prefix: `demo-${lang}`,
    name: data.name,
  });
  await check(
    admin
      .from("profiles")
      .update({
        institution: data.institution,
        theme: "light",
        ai_notice_accepted_at: new Date().toISOString(),
        daily_focus_goal_min: 120,
      })
      .eq("id", account.id),
  );

  const subjects: Record<string, string> = {};
  for (const s of data.subjects) {
    const row = await check(
      admin
        .from("subjects")
        .insert({
          user_id: account.id,
          name: s.name,
          color: s.color,
          icon: s.icon,
          professor: s.professor,
          schedule_slots: s.slots,
        })
        .select("id")
        .single(),
    );
    subjects[s.key] = row.id;
    await check(
      admin.from("subject_topics").insert(
        s.topics.map((t, i) => ({
          user_id: account.id,
          subject_id: row.id,
          title: t.title,
          done: t.done,
          position: i + 1,
        })),
      ),
    );
  }

  await check(
    admin.from("assessments").insert(
      data.assessments.map((a) => ({
        user_id: account.id,
        subject_id: subjects[a.subject],
        title: a.title,
        kind: a.kind,
        date: day(a.inDays),
      })),
    ),
  );
  await check(
    admin.from("goals").insert(
      data.goals.map((g) => ({
        user_id: account.id,
        subject_id: g.subject ? subjects[g.subject] : null,
        title: g.title,
        duration_min: g.minutes,
        date: day(0),
        completed_at: g.done ? new Date().toISOString() : null,
      })),
    ),
  );

  // The summary already made from the PDF (its reading is saved, as after Arquivos).
  const fileId = crypto.randomUUID();
  await check(
    admin.from("files").insert({
      id: fileId,
      user_id: account.id,
      subject_id: subjects.anatomia,
      name: data.summary.file,
      kind: "pdf",
      mime_type: "application/pdf",
      size_bytes: 482_000,
      storage_path: `${account.id}/${fileId}`,
      sha256: fileId.replace(/-/g, "").padEnd(64, "0"),
      uploaded_at: new Date().toISOString(),
    }),
  );
  const doc = await check(
    admin
      .from("documents")
      .insert({
        user_id: account.id,
        file_id: fileId,
        status: "pronto",
        content_hash: fileId.replace(/-/g, "").padEnd(64, "1"),
        page_count: data.pdf.pages.length,
      })
      .select("id")
      .single(),
  );
  await check(
    admin.from("document_chunks").insert(
      data.pdf.pages.map((p, i) => ({
        user_id: account.id,
        document_id: doc.id,
        position: i,
        page: i + 1,
        text: `${p.heading}\n${p.body}`,
      })),
    ),
  );
  let point = 0;
  const content = {
    titulo: data.summary.title,
    topicos: data.summary.topics.map((t, ti) => ({
      id: `t${ti}`,
      titulo: t.title,
      pontos: t.points.map((texto) => ({
        id: `p${point++}`,
        texto,
        fonte: { documentId: doc.id, pagina: Math.min(12, ti * 4 + 1) },
      })),
    })),
    termosChave: data.summary.terms.map((t) => ({
      termo: t.term,
      definicao: t.definition,
    })),
    pontosDeAtencao: [],
  };
  const summary = await check(
    admin
      .from("summaries")
      .insert({
        user_id: account.id,
        subject_id: subjects.anatomia,
        title: data.summary.title,
        document_ids: [doc.id],
        content,
        detail: "completo",
        provider: "mock",
      })
      .select("id")
      .single(),
  );

  const questions = await check(
    admin
      .from("questions")
      .insert(
        data.test.questions.map((q) => ({
          user_id: account.id,
          subject_id: subjects.anatomia,
          status: "aprovada",
          origin: "manual",
          type: "multipla_escolha",
          topic: q.topic,
          difficulty: q.difficulty,
          statement: q.statement,
          options: q.options,
          answer: { index: q.answer },
          explanation: q.explanation,
        })),
      )
      .select("id, statement"),
  );
  const questionIds = data.test.questions.map(
    (q) => questions.find((r) => r.statement === q.statement)!.id,
  );
  const test = await check(
    admin
      .from("tests")
      .insert({
        user_id: account.id,
        subject_id: subjects.anatomia,
        title: data.test.title,
        config: {
          counts: { facil: 1, medio: 2, dificil: 1 },
          mode: "treino",
          timeLimitMin: null,
          shuffle: false,
        },
        question_ids: questionIds,
      })
      .select("id")
      .single(),
  );

  // A test already done (3 of 4 right): "Acerto médio" shows a number.
  await seedFinishedAttempt(account, {
    testId: test.id,
    questionIds,
    responses: [{ index: 1 }, { index: 2 }, { index: 2 }, { index: 0 }],
    finishedAt: new Date(Date.now() - 2 * 86_400_000),
  });

  // Twelve days in a row of focus: the streak.
  await check(
    admin.from("focus_sessions").insert(
      Array.from({ length: 11 }, (_, i) => {
        const end = new Date(Date.now() - (i + 1) * 86_400_000);
        return {
          user_id: account.id,
          kind: "foco",
          planned_min: 50,
          actual_min: 45,
          completed: true,
          started_at: new Date(end.getTime() - 45 * 60_000).toISOString(),
          ended_at: end.toISOString(),
        };
      }),
    ),
  );

  const { pageIds } = await seedNotebook(account, {
    title: data.notebookTitle,
    subjectId: subjects.anatomia,
    pages: [{ background: "pautado" }],
  });

  // The group: five classmates ahead and behind her this week.
  const mates = [];
  for (const mate of data.classmates) {
    const person = await classmate(mate.name);
    await seedFocus(person, mate.focusMinutes);
    mates.push(person);
  }
  await seedFocus(account, 150);
  await seedGroup(data.groupName, [account, ...mates]);

  return {
    account,
    subjects,
    summaryId: summary.id,
    testId: test.id,
    notebookPageId: pageIds[0],
  };
}

/** Signs the page in as the demonstration account (the E2E's magic-link shortcut). */
export async function enter(page: Page, demo: Demo, path = "/inicio") {
  await signIn(page, demo.account, path);
}
