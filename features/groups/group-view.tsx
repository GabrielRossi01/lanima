"use client";

import { Copy, Settings2, Share2, UserPlus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import type { MyGroup, Period } from "@/lib/groups/model";
import { useOnline } from "@/lib/hooks/use-online";
import { errorTag } from "@/lib/supabase/errors";
import { ActivityFeed } from "./activity-feed";
import { GroupSheet } from "./group-sheet";
import { copyText, shareInvite } from "./invite";
import { NoGroup, PointRules } from "./no-group";
import { useLeaderboard, useMyGroup } from "./queries";
import { Ranking } from "./ranking";
import { useGroupLive } from "./use-group-live";

/** "Convidar para o grupo": the code with "Copiar" and "Compartilhar link" (Ranking.html). */
function InviteCard({ group }: { group: MyGroup }) {
  return (
    <Card padding="compact">
      <CardHeader title="Convidar para o grupo" />
      <div className="flex items-center gap-2">
        <span className="flex h-11 flex-1 items-center justify-center rounded-md bg-surface-alt text-lg font-bold tracking-[3px] text-accent">
          {group.invite_code}
        </span>
        <IconButton
          icon={Copy}
          label="Copiar código"
          onClick={() => void copyText(group.invite_code, "Código copiado")}
        />
      </div>
      <Button
        variant="secondary"
        size="s"
        icon={Share2}
        onClick={() => void shareInvite(group.invite_code, group.name)}
      >
        Compartilhar link
      </Button>
    </Card>
  );
}

/** Grupo e ranking (Ranking.html): without a group, create or join; with one, its ranking. */
export function GroupView() {
  const online = useOnline();
  const group = useMyGroup();
  const [period, setPeriod] = useState<Period>("semana");
  const ranking = useLeaderboard(group.data?.id, period);
  // Live: when someone of the group scores (or comes and goes), the screen reads it again.
  useGroupLive(group.data?.id);
  const [managing, setManaging] = useState(false);

  if (group.isPending) {
    return (
      <div aria-busy className="flex flex-col gap-5">
        <div className="h-20 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
        <div className="h-96 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />
      </div>
    );
  }
  if (group.error && group.data === undefined) {
    return (
      <Card>
        <p className="type-body m-0">Não foi possível carregar o seu grupo.</p>
        <p className="type-caption m-0 text-fg-2">grupo: {errorTag(group.error)}</p>
      </Card>
    );
  }

  const mine = group.data;
  if (!mine) {
    return (
      <>
        <PageHeader
          title="Grupo de estudos"
          subtitle="Estude junto com a turma. O ranking mostra só o progresso, nunca suas notas ou arquivos."
        />
        <NoGroup />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Grupo de estudos"
        subtitle={`${mine.name} · ${mine.member_count} ${mine.member_count === 1 ? "participante" : "participantes"}`}
        actions={
          <>
            <Button variant="secondary" icon={Settings2} onClick={() => setManaging(true)}>
              Grupo
            </Button>
            <Button icon={UserPlus} onClick={() => void shareInvite(mine.invite_code, mine.name)}>
              Convidar
            </Button>
          </>
        }
      />
      {!online && (
        <p role="status" className="type-caption mt-0 mb-4 text-fg-2">
          Sem internet: o ranking mostra os pontos de quando você esteve online.
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <Ranking rows={ranking.data} error={ranking.error} period={period} onPeriod={setPeriod} />
        <aside
          aria-label="Sobre o grupo"
          className="grid min-w-0 grid-cols-1 content-start gap-4 md:grid-cols-2 xl:grid-cols-1"
        >
          <Card padding="compact">
            <CardHeader title="Como ganhar pontos" />
            <PointRules />
            <p className="type-caption m-0 text-fg-2">O grupo vê só o progresso, nunca suas notas ou arquivos.</p>
          </Card>
          <InviteCard group={mine} />
          {/* Below the two cards before 1280 px: the whole width, not half of it. */}
          <ActivityFeed className="md:col-span-2 xl:col-span-1" />
        </aside>
      </div>
      <GroupSheet open={managing} onClose={() => setManaging(false)} group={mine} />
    </>
  );
}
