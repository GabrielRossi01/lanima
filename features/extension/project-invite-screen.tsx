"use client";

import { BriefcaseBusiness } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthFrame } from "@/components/layout/auth-frame";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { Splash } from "@/features/auth/splash";
import { clearPendingInvite, savePendingInvite } from "@/features/groups/pending-invite";
import { useProfile } from "@/features/profile/queries";
import { cn } from "@/lib/cn";
import { projectInviteHref, shortDay } from "@/lib/extension/model";
import { extensionHref } from "@/lib/extension/links";
import type { IsoDate } from "@/lib/dates/calendar";
import { CODE_PATTERN, cleanCode } from "@/lib/groups/model";
import { SUBJECT_BG } from "@/lib/subjects/colors";
import { chooseProject } from "./prefs";
import { teamError, useJoinProject, useProjectPreview } from "./queries";

const FACES = ["rosa", "verde", "amarelo", "lilas"] as const;

/**
 * /entrar/projeto/HIP-7Q3 (approved drawing): the invite to an extension project's team, opened from
 * a link. Signed in, she joins; signed out, she creates an account or signs in and comes back here;
 * not done with the onboarding, the code waits for its last step.
 */
export function ProjectInviteScreen() {
  const params = useParams<{ codigo: string }>();
  const code = cleanCode(decodeURIComponent(params.codigo ?? ""));
  const router = useRouter();
  const auth = useAuth();
  const signedIn = auth.status === "signed-in" || auth.status === "offline";
  const profile = useProfile();
  const [attempt, setAttempt] = useState(0);
  const preview = useProjectPreview(code, auth.status !== "loading", signedIn, attempt);
  const join = useJoinProject();
  const [error, setError] = useState<string | undefined>();
  const onboarded = Boolean(profile.data?.onboarding_completed_at);

  // Until she is in the team, the code waits on this device (sign-up, onboarding).
  useEffect(() => {
    if (CODE_PATTERN.test(code) && !(signedIn && onboarded)) savePendingInvite(code, "projeto");
  }, [code, signedIn, onboarded]);

  if (preview.status === "loading" || (signedIn && profile.isPending)) return <Splash />;
  if (preview.status === "failed") {
    return (
      <AuthFrame>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
          <h1 className="type-h1 m-0">Não foi possível abrir o convite</h1>
          <p className="type-body m-0 text-fg-2">Confira sua internet e tente de novo. O convite continua valendo.</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Tentar de novo
          </Button>
        </div>
      </AuthFrame>
    );
  }

  const project = preview.data;
  const here = encodeURIComponent(projectInviteHref(code));

  async function enter() {
    setError(undefined);
    try {
      const id = await join.mutateAsync(code);
      if (!id) return setError("Este convite não vale mais. Peça um código novo a quem coordena o projeto.");
      clearPendingInvite();
      chooseProject(id);
      toast({ title: "Você entrou na equipe", description: project?.name, tone: "success" });
      router.replace(extensionHref(id, "equipe"));
    } catch (failure) {
      setError(teamError(failure));
    }
  }

  const details = project
    ? [
        project.advisor && `Orientação: ${project.advisor}`,
        project.due_date && `entrega final em ${shortDay(project.due_date as IsoDate)}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <AuthFrame>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-6">
        {!project ? (
          <section className="flex flex-col items-center gap-3 rounded-[24px] border border-line bg-surface px-5 py-7 text-center shadow-card">
            <h1 className="type-h1 m-0">Este convite não vale mais</h1>
            <p className="type-body m-0 text-fg-2">
              O código {code || "do link"} não é de nenhum projeto. Talvez um código novo tenha sido gerado: peça a quem
              coordena o projeto.
            </p>
            <ButtonLink href={signedIn ? "/extensao" : "/entrar"} variant="secondary">
              {signedIn ? "Ir para Extensão" : "Entrar no Lanima"}
            </ButtonLink>
          </section>
        ) : (
          <>
            <section
              aria-labelledby="convite-projeto"
              className="flex flex-col items-center gap-3 rounded-[24px] border border-line bg-surface px-5 py-6 text-center shadow-card"
            >
              <span
                aria-hidden
                className="flex size-16 items-center justify-center rounded-[18px] bg-active text-accent"
              >
                <BriefcaseBusiness size={30} strokeWidth={1.75} />
              </span>
              <p className="type-body m-0 text-fg-2">Convite para o projeto de extensão</p>
              <h1
                id="convite-projeto"
                className="m-0 font-serif text-[28px] leading-[34px] font-semibold tracking-[-0.5px] wrap-break-word"
              >
                {project.name}
              </h1>
              {details && (
                <p className="type-body m-0 text-fg-2">{details.charAt(0).toUpperCase() + details.slice(1)}</p>
              )}
              <div className="flex items-center gap-2.5">
                {project.initials.length > 0 && (
                  <span aria-hidden className="flex">
                    {project.initials.map((ini, i) => (
                      <span
                        key={`${ini}-${i}`}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-full text-[11px] font-semibold text-ink ring-2 ring-surface",
                          SUBJECT_BG[FACES[i % FACES.length]],
                          i > 0 && "-ml-1",
                        )}
                      >
                        {ini}
                      </span>
                    ))}
                  </span>
                )}
                <span className="type-body text-fg-2">
                  {project.member_count} {project.member_count === 1 ? "pessoa na equipe" : "pessoas na equipe"}
                </span>
              </div>
              <span className="rounded-full bg-surface-alt px-3 py-1.5 text-[13px] font-bold tracking-[2px] text-accent">
                {code}
              </span>
            </section>

            {project.is_member ? (
              <p role="status" className="type-body m-0 text-center text-fg-2">
                Você já está nesta equipe.
              </p>
            ) : signedIn ? (
              <p className="type-body m-0 text-center text-fg-2">
                Você vai editar o quadro e o cronograma e registrar suas horas e fotos. Suas matérias, notas e arquivos
                continuam só seus.
              </p>
            ) : (
              <p className="type-body m-0 text-center text-fg-2">
                Entre ou crie sua conta para participar. O convite continua valendo depois.
              </p>
            )}
            {error && (
              <p role="alert" className="type-body m-0 text-center text-danger-text">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2.5">
              {!signedIn ? (
                <>
                  <ButtonLink href={`/criar-conta?proxima=${here}`}>Criar conta</ButtonLink>
                  <ButtonLink href={`/entrar?proxima=${here}`} variant="secondary">
                    Já tenho conta
                  </ButtonLink>
                </>
              ) : !onboarded ? (
                <ButtonLink href="/boas-vindas">Continuar o cadastro</ButtonLink>
              ) : project.is_member ? (
                <ButtonLink href="/extensao">Abrir o projeto</ButtonLink>
              ) : (
                <>
                  <Button onClick={() => void enter()} disabled={join.isPending}>
                    {join.isPending ? "Entrando…" : "Entrar no projeto"}
                  </Button>
                  <ButtonLink href="/inicio" variant="ghost">
                    Agora não
                  </ButtonLink>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </AuthFrame>
  );
}
