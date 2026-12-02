import { daysBetween, weekdayOf, WEEKDAY_LONG, type IsoDate } from "@/lib/dates/calendar";

/**
 * What each notification says (Perfil › Notificações, section 7.11). Pure: the cron routes
 * (app/api/cron) gather the data and send. At most one of each kind a day.
 */

export type PushKind = "estudo" | "provas" | "grupo";

export interface PushMessage {
  kind: PushKind;
  title: string;
  body: string;
  /** The screen it opens. */
  url: string;
}

/** Assessments are announced 3 days and 1 day before. */
export const ASSESSMENT_NOTICE_DAYS = [3, 1] as const;

const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "Quinta, 4 dez." */
export function noticeDate(day: IsoDate): string {
  const weekday = WEEKDAY_LONG[weekdayOf(day) - 1];
  const [, month, date] = day.split("-").map(Number);
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${date} ${MONTHS_SHORT[month - 1]}.`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface UpcomingAssessment {
  title: string;
  subjectId: string | null;
  subject: string | null;
  date: IsoDate;
  /** Topics of the subject not marked as done. */
  topicsLeft: number;
}

/**
 * "P1 de Bioquímica em 3 dias" / "Amanhã: Seminário de Imunologia". The nearest one is named;
 * the others are counted. Null when none is 3 days or 1 day away.
 */
export function assessmentsMessage(today: IsoDate, all: readonly UpcomingAssessment[]): PushMessage | null {
  const due = all
    .map((a) => ({ ...a, days: daysBetween(today, a.date) }))
    .filter((a) => (ASSESSMENT_NOTICE_DAYS as readonly number[]).includes(a.days))
    .sort((a, b) => a.days - b.days || a.title.localeCompare(b.title, "pt-BR"));
  if (due.length === 0) return null;
  const [first, ...rest] = due;
  const name = first.subject ? `${first.title} de ${first.subject}` : first.title;
  const title = first.days === 1 ? `Amanhã: ${name}` : `${name} em ${first.days} dias`;
  const body = [
    noticeDate(first.date),
    first.topicsLeft > 0
      ? `${first.topicsLeft === 1 ? "Falta" : "Faltam"} ${plural(first.topicsLeft, "tópico", "tópicos")} para revisar.`
      : null,
    rest.length > 0 ? `E mais ${plural(rest.length, "avaliação chegando", "avaliações chegando")}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return { kind: "provas", title, body, url: first.subjectId ? `/materias/${first.subjectId}` : "/inicio" };
}

export interface ReviewTopic {
  topic: string;
  subject: string | null;
}

/**
 * "3 tópicos para revisar": topics under 60% in her latest attempts (the "Para revisar" of Resumos
 * e testes). Tests started and not finished stay on the device until they end, so the server can't
 * count them: the app shows those itself. Null when there is nothing to review.
 */
export function studyMessage(review: readonly ReviewTopic[]): PushMessage | null {
  const [first] = review;
  if (!first) return null;
  return {
    kind: "estudo",
    title: `${plural(review.length, "tópico", "tópicos")} para revisar`,
    body: `${first.subject ? `${first.subject}: ` : ""}${first.topic}${review.length > 1 ? ` e mais ${review.length - 1}` : ""}.`,
    url: "/estudo",
  };
}

/** "Júlia passou você no ranking da semana" · "Faltam 40 pts para voltar ao 2º lugar." */
export function groupMessage(input: { passer: string; missing: number; backTo: number }): PushMessage {
  const points = input.missing === 1 ? "Falta 1 pt" : `Faltam ${input.missing} pts`;
  return {
    kind: "grupo",
    title: `${input.passer || "Alguém"} passou você no ranking da semana`,
    body: `${points} para voltar ao ${input.backTo}º lugar.`,
    url: "/grupo",
  };
}
