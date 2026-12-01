"use client";

import { Users } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatPoints, type LeaderboardRow } from "@/lib/groups/model";
import { MemberAvatar } from "./group-sheet";
import { useLeaderboard, useMyGroup } from "./queries";
import { useGroupLive } from "./use-group-live";

/** The lines Início shows: the top 3 and, when she is further down, her own. */
export function miniRanking(rows: readonly LeaderboardRow[]): { row: LeaderboardRow; position: number }[] {
  const visible = rows.filter((r) => !r.hidden);
  const top = visible.slice(0, 3).map((row, i) => ({ row, position: i + 1 }));
  const me = visible.findIndex((r) => r.is_me);
  return me >= 3 ? [...top, { row: visible[me], position: me + 1 }] : top;
}

/** "Ranking da semana" on Início (section 7.3): top 3 + you. */
export function HomeRanking() {
  const group = useMyGroup();
  const ranking = useLeaderboard(group.data?.id, "semana");
  useGroupLive(group.data?.id);

  if (group.data === null) {
    return (
      <Card>
        <CardHeader title="Ranking da semana" />
        <p className="type-body m-0 text-fg-2">Entre num grupo para ver o ranking da turma.</p>
        <ButtonLink href="/grupo" icon={Users} variant="secondary" size="s" className="self-start">
          Criar ou entrar num grupo
        </ButtonLink>
      </Card>
    );
  }

  const lines = ranking.data ? miniRanking(ranking.data) : null;
  return (
    <Card>
      <CardHeader
        title="Ranking da semana"
        action={
          <ButtonLink href="/grupo" variant="ghost" size="s">
            Ver ranking
          </ButtonLink>
        }
      />
      {!lines ? (
        <div aria-busy className="h-28 animate-pulse rounded-md bg-surface-alt motion-reduce:animate-none" />
      ) : lines.length === 0 ? (
        <p className="type-body m-0 text-fg-2">Ninguém pontuou ainda nesta semana.</p>
      ) : (
        <ol aria-label="Ranking da semana" className="m-0 flex list-none flex-col gap-2 p-0">
          {lines.map(({ row, position }) => (
            <li
              key={row.user_id}
              aria-current={row.is_me ? "true" : undefined}
              // As in the mockups: every line on --surface-alt, hers on --active with a --brand outline.
              className={cn(
                "flex items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-2.5",
                row.is_me ? "border-brand bg-active" : "border-transparent bg-surface-alt",
              )}
            >
              <span className="w-5 text-center text-sm font-bold text-fg-2">{position}</span>
              <MemberAvatar name={row.name} path={row.avatar_path} userId={row.user_id} me={row.is_me} size={32} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">
                {row.is_me ? "Você" : row.name || "Sem nome"}
              </span>
              <span className="text-sm font-bold whitespace-nowrap text-accent">{formatPoints(row.points)}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
