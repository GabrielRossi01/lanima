"use client";

import { Copy, LogOut, RefreshCw, Share2, UserMinus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { toast } from "@/components/ui/toast";
import { MemberAvatar } from "@/features/groups/group-sheet";
import { copyText, shareLink } from "@/features/groups/invite";
import { cn } from "@/lib/cn";
import {
  formatMinutes,
  hoursProgress,
  MAX_TEAM,
  nextCoordinator,
  projectInviteHref,
  teamMembers,
  type ProjectRow,
  type TeamPerson,
} from "@/lib/extension/model";
import { teamError, useRemoveTeamMember, useRenewProjectCode } from "./queries";

/** The project's invite, absolute (it goes out of the app). */
export function projectInviteUrl(code: string): string {
  return new URL(projectInviteHref(code), window.location.origin).toString();
}

export function shareProjectInvite(project: Pick<ProjectRow, "invite_code" | "name">): Promise<void> {
  return shareLink({
    url: projectInviteUrl(project.invite_code),
    title: "Convite para o projeto de extensão",
    text: `Entre na equipe do projeto de extensão “${project.name}” no Lanima. Código: ${project.invite_code}`,
  });
}

const nameOf = (person: Pick<TeamPerson, "name" | "is_me">) =>
  person.is_me ? `Você · ${person.name || "sem nome"}` : person.name || "Sem nome";

/**
 * Equipe (approved drawing): the people with their hours, who coordinates, the code and its link,
 * and leaving. Removing someone and a new code: only who coordinates.
 */
export function TeamTab({
  project,
  people,
  leads,
  online,
  onLeave,
}: {
  project: ProjectRow;
  people: readonly TeamPerson[] | undefined;
  leads: boolean;
  online: boolean;
  /** Leaving (or, alone, deleting the project): asked and done by the screen. */
  onLeave: () => void;
}) {
  const [removing, setRemoving] = useState<TeamPerson | null>(null);
  const [renewing, setRenewing] = useState(false);
  const remove = useRemoveTeamMember();
  const renew = useRenewProjectCode();

  if (!people) {
    return <div aria-busy className="h-80 animate-pulse rounded-card bg-surface-alt motion-reduce:animate-none" />;
  }

  const members = teamMembers(people);
  // Her line first, then the others in the order they joined.
  const ordered = [...members.filter((p) => p.is_me), ...members.filter((p) => !p.is_me)];
  const formers = people.filter((p) => !p.is_member && p.minutes > 0);
  const total = people.reduce((sum, p) => sum + p.minutes, 0);
  const heir = nextCoordinator(people);
  const alone = members.length <= 1;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="min-w-0">
        <CardHeader
          title={
            <>
              Pessoas{" "}
              <span className="font-normal text-fg-2">
                · {members.length} de {MAX_TEAM}
              </span>
            </>
          }
          action={
            <span className="text-sm text-fg-2">
              Equipe: <strong className="font-semibold text-fg">{formatMinutes(total)}</strong> registradas
            </span>
          }
        />
        <ul aria-label="Pessoas da equipe" className="m-0 flex list-none flex-col gap-1 p-0">
          {ordered.map((person) => {
            const progress = hoursProgress(person.minutes, project.required_hours);
            return (
              <li
                key={person.user_id}
                aria-current={person.is_me ? "true" : undefined}
                className={cn("flex items-center gap-3.5 rounded-lg p-3", person.is_me && "bg-active")}
              >
                <MemberAvatar
                  name={person.name}
                  path={person.avatar_path}
                  userId={person.user_id}
                  me={person.is_me}
                  size={48}
                  className={person.is_me ? "ring-2 ring-surface" : undefined}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold wrap-break-word text-fg">{nameOf(person)}</span>
                    {person.is_coordinator && (
                      <span className="rounded-full bg-active px-2.5 py-0.5 text-xs font-semibold text-accent">
                        Coordena
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <ProgressBar
                      value={progress.percent}
                      label={`Horas de ${person.is_me ? "você" : person.name || "sem nome"}`}
                      tone="success"
                      className="w-44 max-w-full"
                    />
                    <span className="text-[13px] text-fg-2">
                      {formatMinutes(person.minutes)} de {project.required_hours}h
                    </span>
                  </span>
                </span>
                {leads && !person.is_me && (
                  <Button
                    variant="secondary"
                    size="s"
                    icon={UserMinus}
                    className="text-danger-text"
                    aria-label={`Remover ${person.name || "esta pessoa"} do projeto`}
                    disabled={!online}
                    onClick={() => setRemoving(person)}
                  >
                    Remover
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {formers.length > 0 && (
          <p className="type-caption m-0 text-fg-2">
            Saíram do projeto e deixaram horas registradas:{" "}
            {formers.map((p) => `${p.name || "sem nome"} (${formatMinutes(p.minutes)})`).join(", ")}.
          </p>
        )}
      </Card>

      <aside aria-label="Convite e saída" className="flex min-w-0 flex-col gap-4">
        <Card padding="compact" className="flex flex-col gap-3">
          <CardHeader title="Convidar para o projeto" />
          <div className="flex items-center gap-2">
            <span className="flex h-12 flex-1 items-center justify-center rounded-md bg-surface-alt text-lg font-bold tracking-[3px] text-accent">
              {project.invite_code}
            </span>
            <IconButton
              icon={Copy}
              label="Copiar código"
              onClick={() => void copyText(project.invite_code, "Código copiado")}
            />
          </div>
          <Button variant="secondary" icon={Share2} onClick={() => void shareProjectInvite(project)}>
            Compartilhar link
          </Button>
          <p className="type-caption m-0 text-fg-2">
            Quem entra vê e edita o quadro e o cronograma, e registra as próprias horas e fotos. Matérias, notas e
            arquivos de cada pessoa continuam só dela.
          </p>
          {leads && (
            <Button variant="ghost" icon={RefreshCw} disabled={!online} onClick={() => setRenewing(true)}>
              Gerar código novo
            </Button>
          )}
        </Card>

        <div className="flex flex-col gap-1.5 px-1">
          <Button variant="secondary" icon={LogOut} className="text-danger-text" disabled={!online} onClick={onLeave}>
            {alone && leads ? "Sair e excluir o projeto" : "Sair do projeto"}
          </Button>
          <p className="type-caption m-0 text-center text-fg-2">
            {alone
              ? "Você é a única pessoa da equipe: sair exclui o projeto."
              : leads && heir
                ? `Se você sair, ${heir.name || "quem entrou primeiro"} passa a coordenar. Suas horas e fotos ficam no projeto.`
                : "Suas horas e fotos ficam no projeto, com o seu nome."}
          </p>
          {!online && (
            <p className="type-caption m-0 text-center text-fg-2">Para mudar a equipe, conecte-se à internet.</p>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={removing !== null}
        title={`Remover ${removing?.name || "esta pessoa"}?`}
        description={`${removing?.name || "Esta pessoa"} deixa de ver o projeto e de ser responsável pelos cartões. As horas e fotos que registrou ficam.`}
        confirmLabel="Remover"
        danger
        busy={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const person = removing!;
          remove
            .mutateAsync({ projectId: project.id, memberId: person.user_id })
            .then(() => {
              setRemoving(null);
              toast({ title: `${person.name || "A pessoa"} saiu da equipe` });
            })
            .catch((error: unknown) =>
              toast({ title: "Não foi possível remover", description: teamError(error), tone: "danger" }),
            );
        }}
      />

      <ConfirmDialog
        open={renewing}
        title="Gerar código novo?"
        description="O código e o link de agora deixam de funcionar. Quem já está na equipe continua."
        confirmLabel="Gerar código novo"
        busy={renew.isPending}
        onClose={() => setRenewing(false)}
        onConfirm={() => {
          renew
            .mutateAsync(project.id)
            .then((code) => {
              setRenewing(false);
              toast({ title: "Código novo", description: code, tone: "success" });
            })
            .catch((error: unknown) =>
              toast({ title: "Não foi possível gerar", description: teamError(error), tone: "danger" }),
            );
        }}
      />
    </div>
  );
}
