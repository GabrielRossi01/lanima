import { z } from "zod";
import { formatFocused } from "@/lib/focus/sessions";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Study groups and the ranking (section 7.10). The rules live in the database
 * (supabase/migrations/20261129000001_groups_ranking.sql); this is what the screens need around
 * them: codes, periods, the feed's sentences and the errors' messages.
 */

type Functions = Database["public"]["Functions"];
/** The generated types say every column of a function's table is set; a photo may not be. */
type WithPhoto<T> = Omit<T, "avatar_path"> & { avatar_path: string | null };
export type LeaderboardRow = WithPhoto<Functions["group_leaderboard"]["Returns"][number]>;
export type ActivityRow = WithPhoto<Functions["group_activity"]["Returns"][number]>;
export type GroupMember = WithPhoto<Functions["my_group_members"]["Returns"][number]>;
export type MyGroup = Functions["my_group"]["Returns"][number];

export const MAX_MEMBERS = 30;

export const PERIODS = ["semana", "mes", "semestre"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = { semana: "Semana", mes: "Mês", semestre: "Semestre" };

/** How to earn points (section 5), as "Como ganhar pontos" shows them. */
export const POINT_RULES = [
  { label: "1 hora no modo foco", points: 10 },
  { label: "Meta concluída", points: 5 },
  { label: "Teste concluído (+3 com 70% ou mais)", points: 5 },
  { label: "Dia de sequência", points: 3 },
] as const;

/** "bio 4k2", "BIO4K2" → "BIO-4K2" (as the database reads it). */
export function cleanCode(text: string): string {
  const c = text.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
}

/** What she types in the code field, shaped as she goes: "bio4" → "BIO-4". */
export function maskCode(text: string): string {
  const c = text
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  return c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
}

export const CODE_PATTERN = /^[A-Z]{3}-[A-Z0-9]{3}$/;

export const groupNameSchema = z
  .string()
  .trim()
  .min(1, { error: "Dê um nome para o grupo." })
  .max(60, { error: "Use até 60 caracteres." });

export const codeSchema = z
  .string()
  .transform(cleanCode)
  .refine((c) => CODE_PATTERN.test(c), { error: "O código tem 3 letras e 3 letras ou números, como BIO-4K2." });

/** The link that invites to a group: /entrar/BIO-4K2. */
export function inviteHref(code: string): string {
  return `/entrar/${encodeURIComponent(code)}`;
}

/** "MA" for "Maria", "JL" for "Júlia Lima". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

const AVATAR_COLORS = ["rosa", "verde", "amarelo", "lilas", "celeste"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

/** Each person keeps one pastel (from the id): the ranking's initials look the same on every device. */
export function avatarColor(userId: string): AvatarColor {
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

/** "1.240 pts" */
export function formatPoints(points: number): string {
  return `${points.toLocaleString("pt-BR")} pts`;
}

/** "Faltam 170 pts para o 1º", or null when she is first (or alone). */
export function gapToFirst(rows: readonly Pick<LeaderboardRow, "points" | "is_me">[]): string | null {
  const first = rows[0];
  const me = rows.find((r) => r.is_me);
  if (!first || !me || first.is_me || me.points >= first.points) return null;
  const gap = first.points - me.points;
  return `Faltam ${gap.toLocaleString("pt-BR")} ${gap === 1 ? "pt" : "pts"} para o 1º`;
}

/** "3 dias seguidos · 18 metas · 24h de foco" (a person's line in the ranking). */
export function rankingDetail(row: Pick<LeaderboardRow, "streak" | "goals" | "tests" | "focus_minutes">): string {
  const parts = [
    `${row.streak} ${row.streak === 1 ? "dia seguido" : "dias seguidos"}`,
    `${row.goals} ${row.goals === 1 ? "meta" : "metas"}`,
    `${row.tests} ${row.tests === 1 ? "teste" : "testes"}`,
    `${formatFocused(row.focus_minutes)} de foco`,
  ];
  return parts.join(" · ");
}

/** The feed's sentence, without the person's name: "fez 2h de foco em Bioquímica". */
export function activityText(kind: string, payload: unknown): string {
  const p = (payload ?? {}) as { minutes?: number; subject?: string; count?: number; days?: number };
  if (kind === "foco") {
    const time = formatFocused(Number(p.minutes) || 0);
    return p.subject ? `fez ${time} de foco em ${p.subject}` : `fez ${time} de foco`;
  }
  if (kind === "metas") {
    const n = Number(p.count) || 0;
    return n === 1 ? "concluiu 1 meta" : `concluiu ${n} metas`;
  }
  if (kind === "teste") return p.subject ? `concluiu um teste de ${p.subject}` : "concluiu um teste";
  if (kind === "sequencia") return `está há ${Number(p.days) || 0} dias seguidos`;
  if (kind === "entrou") return "entrou no grupo";
  return "";
}

/** "agora", "há 20 min", "há 1 h", "ontem", "há 3 dias". */
export function timeAgo(at: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(at)) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

/** The database's group errors, said plainly. */
export function groupErrorMessage(code: string | undefined): string | null {
  if (code === "LQ020") return "Você já está num grupo. Para entrar em outro, saia do atual.";
  if (code === "LQ022") return `Este grupo já tem ${MAX_MEMBERS} pessoas, o máximo.`;
  if (code === "LQ023") return "Muitos códigos errados. Tente de novo daqui a uma hora.";
  if (code === "42501") return "Só quem administra o grupo pode fazer isso.";
  return null;
}
