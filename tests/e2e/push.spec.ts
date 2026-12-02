import { createECDH, randomBytes, randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { todayIn, addDays } from "../../lib/dates/calendar";
import { adminClient, seedAssessment, seedSubject, seedTopics, type TestAccount } from "./helpers/accounts";
import { expect, test } from "./helpers/fixtures";
import { classmate, seedFocus, seedGroup } from "./helpers/groups";
import { seedFinishedAttempt, seedTest } from "./helpers/study";

// Perfil › Notificações and the 8h / 20h rounds (section 7.11). The browser's push service is not
// reachable from a test: the subscription is simulated in the page, and the rounds are checked by
// what the server recorded as sent (push_sent), at most one of each kind a day.

/** A device's keys as a real browser makes them (the server encrypts with them). */
function deviceKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
}

/** Push in the page without a push service: subscribe() hands back a subscription to nowhere. */
async function simulatePush(page: Page) {
  const keys = deviceKeys();
  const endpoint = `https://push.e2e.test/${randomUUID()}`;
  await page.context().grantPermissions(["notifications"]);
  await page.addInitScript(
    ({ endpoint, keys }) => {
      // Kept across reloads, as a browser keeps its permission and subscription.
      const KEY = "e2e-push";
      const stored = () => localStorage.getItem(KEY);
      const make = () => ({
        endpoint,
        expirationTime: null,
        toJSON: () => ({ endpoint, expirationTime: null, keys }),
        unsubscribe: async () => {
          localStorage.setItem(KEY, "granted");
          return true;
        },
      });
      // Headless browsers answer "denied" whatever was granted: asked, she says yes.
      Object.defineProperty(Notification, "permission", {
        get: () => (stored() ? "granted" : "default"),
      });
      Notification.requestPermission = async () => {
        if (!stored()) localStorage.setItem(KEY, "granted");
        return "granted";
      };
      PushManager.prototype.subscribe = async function () {
        localStorage.setItem(KEY, "subscribed");
        return make() as unknown as PushSubscription;
      };
      PushManager.prototype.getSubscription = async function () {
        return stored() === "subscribed" ? (make() as unknown as PushSubscription) : null;
      };
    },
    { endpoint, keys },
  );
  return endpoint;
}

async function runCron(page: Page, turno: "manha" | "noite") {
  const response = await page.request.get(`/api/cron/${turno}`, {
    headers: { authorization: `Bearer ${process.env.E2E_CRON_SECRET}` },
  });
  expect(response.status(), await response.text()).toBe(200);
}

async function sentTo(account: TestAccount) {
  const { data } = await adminClient()
    .from("push_sent")
    .select("kind, title, day")
    .eq("user_id", account.id)
    .order("kind")
    .throwOnError();
  return data;
}

/** A subscription "on another device", straight on the server. */
async function seedSubscription(account: TestAccount) {
  await adminClient()
    .from("push_subscriptions")
    .insert({ user_id: account.id, endpoint: `https://push.e2e.test/${randomUUID()}`, ...deviceKeys() })
    .throwOnError();
}

/** iPad and iPhone profiles: Safari in the browser, where notifications need the installed app. */
const apple = (name: string) => /ipad|iphone/.test(name);

test.describe("Notificações", () => {
  test("no iPhone e no iPad sem instalar: mostra como instalar", async ({ page, account }, info) => {
    test.skip(!apple(info.project.name), "Só nos perfis da Apple.");
    expect(account.id).toBeTruthy();
    await page.goto("/perfil");
    const card = page.locator("section", { has: page.getByRole("heading", { name: "Notificações" }) });
    await expect(card.getByText(/só chegam com o Lanima na tela de início/)).toBeVisible({ timeout: 15_000 });
    await expect(card.getByRole("switch", { name: "Lembrete de estudo" })).toBeDisabled();
    await card.getByRole("button", { name: "Como instalar" }).click();
    await expect(page.getByRole("dialog", { name: "Instalar o Lanima" })).toContainText("Tela de Início");
  });

  test("ativar neste aparelho e escolher o que receber", async ({ page, account }, info) => {
    test.skip(apple(info.project.name), "No iPhone e no iPad, só com o app instalado.");
    const endpoint = await simulatePush(page);
    await page.goto("/perfil");
    const card = page.locator("section", { has: page.getByRole("heading", { name: "Notificações" }) });
    await expect(card.getByText("O navegador vai pedir sua permissão.")).toBeVisible({ timeout: 15_000 });
    await expect(card.getByRole("switch", { name: "Atividade do grupo" })).toBeDisabled();

    await card.getByRole("button", { name: "Ativar notificações" }).click();
    // On a first visit the service worker may still be installing: subscribing waits for it.
    await expect(card.getByText("Ativas neste aparelho")).toBeVisible({ timeout: 40_000 });
    await expect(card.getByRole("switch", { name: "Lembrete de estudo" })).toBeChecked();
    await expect(card.getByRole("switch", { name: "Provas e entregas" })).toBeChecked();
    const group = card.getByRole("switch", { name: "Atividade do grupo" });
    await expect(group).not.toBeChecked();
    await group.click();
    await expect(group).toBeChecked();

    await expect
      .poll(async () => {
        const { data } = await adminClient().from("profiles").select("notify_group").eq("id", account.id).single();
        return data?.notify_group;
      })
      .toBe(true);
    const { data: subs } = await adminClient()
      .from("push_subscriptions")
      .select("endpoint")
      .eq("user_id", account.id)
      .throwOnError();
    expect(subs.map((s) => s.endpoint)).toEqual([endpoint]);

    // Leaving this device: it stops getting her notifications.
    await page.goto("/perfil");
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await expect
      .poll(async () => {
        const { data } = await adminClient().from("push_subscriptions").select("id").eq("user_id", account.id);
        return data?.length;
      })
      .toBe(0);
  });

  test("bloqueadas no navegador: diz como liberar", async ({ page, account }, info) => {
    test.skip(apple(info.project.name), "No iPhone e no iPad, só com o app instalado.");
    expect(account.id).toBeTruthy();
    await page.addInitScript(() => {
      Object.defineProperty(Notification, "permission", { get: () => "denied" });
    });
    await page.goto("/perfil");
    const card = page.locator("section", { has: page.getByRole("heading", { name: "Notificações" }) });
    await expect(card.getByText(/estão bloqueadas neste aparelho/)).toBeVisible({ timeout: 15_000 });
    await expect(card.getByRole("button", { name: "Ativar notificações" })).toHaveCount(0);
  });

  test("as rodadas só começam com o segredo da Vercel Cron", async ({ page, account }) => {
    expect(account.id).toBeTruthy();
    expect((await page.request.get("/api/cron/manha")).status()).toBe(401);
    expect((await page.request.get("/api/cron/manha", { headers: { authorization: "Bearer errado" } })).status()).toBe(
      401,
    );
    expect(
      (
        await page.request.get("/api/cron/tarde", {
          headers: { authorization: `Bearer ${process.env.E2E_CRON_SECRET}` },
        })
      ).status(),
    ).toBe(404);
  });

  test("8h: a prova em 3 dias e os tópicos para revisar, uma vez por dia", async ({ page, account }) => {
    const today = todayIn(new Date());
    const subject = await seedSubject(account, { name: "Anatomia Humana", color: "celeste" });
    await seedTopics(account, subject.id, ["Crânio", "Coluna"]);
    await seedAssessment(account, { subject_id: subject.id, title: "P1", kind: "prova", date: addDays(today, 3) });
    await seedAssessment(account, { subject_id: subject.id, title: "P2", kind: "prova", date: addDays(today, 2) });
    const { testId, questionIds } = await seedTest(account, { subjectId: subject.id, title: "Ossos · revisão" });
    await seedFinishedAttempt(account, { testId, questionIds, responses: questionIds.map(() => null) });
    await seedSubscription(account);

    // Someone without a device subscribed gets nothing.
    const other = await classmate("Ana");
    const hers = await seedSubject(other, { name: "Fisiologia", color: "verde" });
    await seedAssessment(other, { subject_id: hers.id, title: "P1", kind: "prova", date: addDays(today, 1) });

    await runCron(page, "manha");
    expect(await sentTo(account)).toEqual([
      { kind: "estudo", title: "2 tópicos para revisar", day: today },
      { kind: "provas", title: "P1 de Anatomia Humana em 3 dias", day: today },
    ]);
    expect(await sentTo(other)).toEqual([]);

    // The cron again the same day: nothing new.
    await runCron(page, "manha");
    expect(await sentTo(account)).toHaveLength(2);
  });

  test("8h: quem desligou um tipo não recebe esse tipo", async ({ page, account }) => {
    const today = todayIn(new Date());
    const subject = await seedSubject(account, { name: "Parasitologia", color: "verde" });
    await seedAssessment(account, {
      subject_id: subject.id,
      title: "Relatório",
      kind: "entrega",
      date: addDays(today, 1),
    });
    await seedSubscription(account);
    await adminClient().from("profiles").update({ notify_assessments: false }).eq("id", account.id).throwOnError();
    await runCron(page, "manha");
    expect(await sentTo(account)).toEqual([]);
  });

  test("20h: alguém passou você no ranking da semana", async ({ page, account }) => {
    const today = todayIn(new Date());
    const bia = await classmate("Bia");
    await seedGroup("Turma da noite", [account, bia]);
    await seedFocus(account, 60);
    await seedSubscription(account);
    await adminClient().from("profiles").update({ notify_group: true }).eq("id", account.id).throwOnError();

    await runCron(page, "noite");
    expect(await sentTo(account)).toEqual([]);

    await seedFocus(bia, 240);
    await runCron(page, "noite");
    expect(await sentTo(account)).toEqual([
      { kind: "grupo", title: "Bia passou você no ranking da semana", day: today },
    ]);
  });
});
