"use client";

import { EyeOff, Flame, Trophy } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/cn";
import {
  formatPoints,
  gapToFirst,
  PERIOD_LABEL,
  PERIODS,
  rankingDetail,
  type LeaderboardRow,
  type Period,
} from "@/lib/groups/model";
import { errorTag } from "@/lib/supabase/errors";
import { MemberAvatar } from "./group-sheet";

const PERIOD_OPTIONS = PERIODS.map((value) => ({ value, label: PERIOD_LABEL[value] }));

/** The names shown: hers is "Você · Maria". */
const nameOf = (row: LeaderboardRow) => (row.is_me ? `Você · ${row.name || "sem nome"}` : row.name || "Sem nome");

/** One of the three steps: the 1st in the middle, taller and dark, with the trophy. */
function Step({ row, position }: { row: LeaderboardRow; position: 1 | 2 | 3 }) {
  const first = position === 1;
  return (
    <li className="flex w-[150px] min-w-0 flex-col items-center gap-2 max-md:w-auto max-md:flex-1">
      {first ? (
        <Trophy aria-hidden size={26} strokeWidth={1.75} className="text-[#D4A03F]" />
      ) : (
        <span aria-hidden className="h-[26px]" />
      )}
      <MemberAvatar
        name={row.name}
        path={row.avatar_path}
        userId={row.user_id}
        me={row.is_me}
        size={first ? 96 : 64}
        className="shadow-[0_0_0_3px_var(--surface),0_0_0_5px_var(--border-strong)] max-md:size-16"
      />
      <span className="max-w-full truncate text-center text-[15px] font-semibold text-fg">{nameOf(row)}</span>
      <span className="text-[13px] font-bold text-accent">{formatPoints(row.points)}</span>
      <span
        className={cn(
          "flex w-full justify-center rounded-t-lg pt-2.5 font-serif text-4xl leading-none font-semibold",
          first
            ? "h-[118px] bg-deep text-white"
            : position === 2
              ? "h-[90px] bg-active text-accent"
              : "h-20 bg-surface-alt text-accent",
        )}
      >
        <span className="sr-only">Posição </span>
        {position}
      </span>
    </li>
  );
}

/** A line of the list: position, photo, name, "3 dias seguidos · …" and the points (or the gap to the 1st). */
function Row({ row, position, gap }: { row: LeaderboardRow; position: number; gap?: string | null }) {
  return (
    <li
      aria-current={row.is_me ? "true" : undefined}
      className={cn(
        "flex items-center gap-3.5 rounded-lg px-4 py-2.5",
        row.is_me ? "border-[1.5px] border-brand bg-active" : "border border-line bg-surface",
      )}
    >
      <span className={cn("w-6 text-center text-base font-bold", row.is_me ? "text-accent" : "text-fg-2")}>
        {position}
      </span>
      {/* Her line has the photo's own color: a ring keeps the circle visible. */}
      <MemberAvatar
        name={row.name}
        path={row.avatar_path}
        userId={row.user_id}
        me={row.is_me}
        className={row.is_me ? "ring-2 ring-surface" : undefined}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-semibold text-fg">{nameOf(row)}</span>
        <span className="flex items-start gap-1.5 text-xs text-fg-2">
          <Flame aria-hidden size={14} strokeWidth={1.75} className="mt-px shrink-0 text-[#D4A03F]" />
          {/* With the gap to the 1st beside it, the line wraps instead of being cut (phones). */}
          <span className={gap ? "max-md:whitespace-normal md:truncate" : "truncate"}>{rankingDetail(row)}</span>
        </span>
      </span>
      {gap ? (
        <span className="text-right text-[13px] font-semibold text-accent max-md:w-24">{gap}</span>
      ) : (
        <span className="text-[15px] font-bold whitespace-nowrap text-accent">{formatPoints(row.points)}</span>
      )}
    </li>
  );
}

interface RankingProps {
  rows: readonly LeaderboardRow[] | undefined;
  error: unknown;
  period: Period;
  onPeriod: (period: Period) => void;
}

/**
 * The ranking (Ranking.html): the podium with the period, her line (with what is missing to the
 * 1st) and the others. Hidden people aren't here; when she is hidden, she is told.
 */
export function Ranking({ rows, error, period, onPeriod }: RankingProps) {
  const me = rows?.find((r) => r.is_me);
  const visible = (rows ?? []).filter((r) => !r.hidden);
  const podium = visible.slice(0, 3);
  const positionOf = (row: LeaderboardRow) => visible.indexOf(row) + 1;
  const rest = visible.slice(3).filter((r) => !r.is_me);
  const order: { row: LeaderboardRow; position: 1 | 2 | 3 }[] = [
    podium[1] && { row: podium[1], position: 2 as const },
    podium[0] && { row: podium[0], position: 1 as const },
    podium[2] && { row: podium[2], position: 3 as const },
  ].filter((x): x is { row: LeaderboardRow; position: 1 | 2 | 3 } => Boolean(x));

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-base font-semibold text-fg">Pódio</h2>
          <SegmentedControl label="Período" options={PERIOD_OPTIONS} value={period} onChange={onPeriod} />
        </div>
        {!rows ? (
          error ? (
            <p className="type-body m-0 text-fg-2">
              Não foi possível carregar o ranking <span className="type-caption">({errorTag(error)})</span>.
            </p>
          ) : (
            <div aria-busy className="h-64 animate-pulse rounded-lg bg-surface-alt motion-reduce:animate-none" />
          )
        ) : podium.length === 0 ? (
          <p className="type-body m-0 py-8 text-center text-fg-2">Ninguém aparece no ranking ainda.</p>
        ) : (
          <ol aria-label="Pódio" className="m-0 flex list-none items-end justify-center gap-4 p-0 pt-2 max-md:gap-2.5">
            {order.map(({ row, position }) => (
              <Step key={row.user_id} row={row} position={position} />
            ))}
          </ol>
        )}
      </Card>

      {me?.hidden && (
        <p role="status" className="type-body m-0 flex items-start gap-2.5 rounded-lg bg-surface-alt px-4 py-3 text-fg">
          <EyeOff aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent" />
          <span>
            Seu perfil está oculto do ranking: o grupo não vê sua linha nem sua atividade.{" "}
            <Link href="/perfil" className="font-semibold text-accent">
              Mudar em Perfil
            </Link>
          </span>
        </p>
      )}

      {rows && (
        <ol aria-label="Ranking" className="m-0 flex list-none flex-col gap-2 p-0">
          {me && !me.hidden && <Row row={me} position={positionOf(me)} gap={gapToFirst(visible)} />}
          {rest.map((row) => (
            <Row key={row.user_id} row={row} position={positionOf(row)} />
          ))}
        </ol>
      )}
    </div>
  );
}
