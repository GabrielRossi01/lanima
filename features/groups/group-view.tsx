"use client";

import { Settings2, Trophy, UserPlus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { errorTag } from "@/lib/supabase/errors";
import { GroupSheet } from "./group-sheet";
import { shareInvite } from "./invite";
import { NoGroup } from "./no-group";
import { useMyGroup } from "./queries";

/** Grupo e ranking (Ranking.html): without a group, create or join; with one, its ranking. */
export function GroupView() {
  const group = useMyGroup();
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
      <EmptyState icon={Trophy} title="Ranking" description="O pódio e a lista chegam no próximo passo." />
      <GroupSheet open={managing} onClose={() => setManaging(false)} group={mine} />
    </>
  );
}
