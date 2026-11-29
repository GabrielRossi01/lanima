"use client";

import { Users } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthFrame } from "@/components/layout/auth-frame";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { Splash } from "@/features/auth/splash";
import { useProfile } from "@/features/profile/queries";
import { cn } from "@/lib/cn";
import { CODE_PATTERN, cleanCode, inviteHref } from "@/lib/groups/model";
import { SUBJECT_BG } from "@/lib/subjects/colors";
import { clearPendingInvite, savePendingInvite } from "./pending-invite";
import { groupError, useGroupPreview, useJoinGroup, useMyGroup } from "./queries";

const FACES = ["rosa", "verde", "amarelo", "lilas"] as const;

/**
 * /entrar/BIO-4K2 (approved drawing): the invite to a study group, opened from a link. Signed in,
 * she joins (or switches from her group, warned); signed out, she creates an account or signs in
 * and comes back here; not done with the onboarding, the code waits for its last step.
 */
export function InviteScreen() {
  const params = useParams<{ codigo: string }>();
  const code = cleanCode(decodeURIComponent(params.codigo ?? ""));
  const router = useRouter();
  const auth = useAuth();
  const signedIn = auth.status === "signed-in" || auth.status === "offline";
  const profile = useProfile();
  const [attempt, setAttempt] = useState(0);
  const preview = useGroupPreview(code, auth.status !== "loading", signedIn, attempt);
  const mine = useMyGroup();
  const join = useJoinGroup();
  const [error, setError] = useState<string | undefined>();
  const onboarded = Boolean(profile.data?.onboarding_completed_at);

  // Until she is in a group, the code waits on this device (sign-up, onboarding).
  useEffect(() => {
    if (CODE_PATTERN.test(code) && !(signedIn && onboarded)) savePendingInvite(code);
  }, [code, signedIn, onboarded]);

  if (preview.status === "loading" || (signedIn && (profile.isPending || mine.isPending))) {
    return <Splash />;
  }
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

  const group = preview.group;
  const here = encodeURIComponent(inviteHref(code));

  async function enter(switchGroup: boolean) {
    setError(undefined);
    try {
      const joined = await join.mutateAsync({ code, switchGroup });
      if (!joined) return setError("Este convite não vale mais. Peça um código novo a quem convidou você.");
      clearPendingInvite();
      toast({ title: "Você entrou no grupo", description: group?.name, tone: "success" });
      router.replace("/grupo");
    } catch (failure) {
      setError(groupError(failure));
    }
  }

  const current = mine.data;
  const sameGroup = current?.invite_code === code;
  const switching = Boolean(signedIn && onboarded && current && !sameGroup);

  return (
    <AuthFrame>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-6">
        {!group ? (
          <section className="flex flex-col items-center gap-3 rounded-[24px] border border-line bg-surface px-5 py-7 text-center shadow-card">
            <h1 className="type-h1 m-0">Este convite não vale mais</h1>
            <p className="type-body m-0 text-fg-2">
              O código {code || "do link"} não é de nenhum grupo. Talvez um código novo tenha sido gerado: peça a quem
              convidou você.
            </p>
            <ButtonLink href={signedIn ? "/grupo" : "/entrar"} variant="secondary">
              {signedIn ? "Ir para Grupo e ranking" : "Entrar no Lanima"}
            </ButtonLink>
          </section>
        ) : (
          <>
            <section
              aria-labelledby="convite-titulo"
              className="flex flex-col items-center gap-3.5 rounded-[24px] border border-line bg-surface px-5 py-6 text-center shadow-card"
            >
              <span
                aria-hidden
                className="flex size-16 items-center justify-center rounded-[18px] bg-active text-accent"
              >
                <Users size={30} strokeWidth={1.75} />
              </span>
              <p className="type-body m-0 text-fg-2">Convite para o grupo de estudos</p>
              <h1
                id="convite-titulo"
                className="m-0 font-serif text-[28px] leading-[34px] font-semibold tracking-[-0.5px] wrap-break-word"
              >
                {group.name}
              </h1>
              <div className="flex items-center gap-2.5">
                {group.initials.length > 0 && (
                  <span aria-hidden className="flex">
                    {group.initials.map((ini, i) => (
                      <span
                        key={`${ini}-${i}`}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-full text-[11px] font-semibold text-ink ring-2 ring-surface",
                          SUBJECT_BG[FACES[i % FACES.length]],
                          // A small overlap: the two letters of each one stay whole.
                          i > 0 && "-ml-1",
                        )}
                      >
                        {ini}
                      </span>
                    ))}
                  </span>
                )}
                <span className="type-body text-fg-2">
                  {group.member_count} {group.member_count === 1 ? "participante" : "participantes"}
                </span>
              </div>
              <span className="rounded-full bg-surface-alt px-3 py-1.5 text-[13px] font-bold tracking-[2px] text-accent">
                {code}
              </span>
            </section>

            {switching ? (
              <p role="status" className="type-body m-0 rounded-lg bg-hl-yellow px-4 py-3.5 text-ink">
                Você já está no grupo <strong className="font-semibold">“{current!.name}”</strong>. Para entrar neste,
                você sai de lá. Seus pontos continuam seus.
              </p>
            ) : sameGroup ? (
              <p role="status" className="type-body m-0 text-center text-fg-2">
                Você já está neste grupo.
              </p>
            ) : !signedIn ? (
              <p className="type-body m-0 text-center text-fg-2">
                Entre ou crie sua conta para participar. O convite continua valendo depois.
              </p>
            ) : (
              <p className="type-body m-0 text-center text-fg-2">
                O grupo vê só o seu progresso: pontos, horas, metas e testes concluídos. Nunca suas notas ou arquivos.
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
              ) : sameGroup ? (
                <ButtonLink href="/grupo">Abrir o grupo</ButtonLink>
              ) : switching ? (
                <>
                  <Button onClick={() => void enter(true)} disabled={join.isPending}>
                    {join.isPending ? "Trocando…" : "Trocar de grupo"}
                  </Button>
                  <ButtonLink href="/grupo" variant="ghost">
                    Ficar onde estou
                  </ButtonLink>
                </>
              ) : (
                <>
                  <Button onClick={() => void enter(false)} disabled={join.isPending}>
                    {join.isPending ? "Entrando…" : "Entrar no grupo"}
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
