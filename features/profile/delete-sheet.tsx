"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { deleteRefusal, isDeleteWord, maskEmail, DELETE_WORD } from "@/lib/account/delete";
import { cleanOtpInput, isValidOtp } from "@/lib/auth/otp";
import { getSupabase } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/supabase/errors";

/** Same wait as the sign-in screen before another e-mail (Supabase refuses sooner ones). */
const RESEND_SECONDS = 60;

const LOSSES = [
  "Tudo o que você criou some de todos os aparelhos: matérias, cadernos, resumos, testes, foco, metas e arquivos.",
  "Você sai do grupo, e seus pontos saem do ranking.",
  "Os projetos de extensão que você coordena passam para outra pessoa da equipe. Sem mais ninguém na equipe, eles são excluídos.",
];

/** Removes her stored files (the Storage API: SQL can't), then the account. */
async function deleteEverything(): Promise<void> {
  const supabase = getSupabase();
  const { data: objects, error } = await supabase.rpc("my_storage_objects");
  if (error) throw error;
  const byBucket = new Map<string, string[]>();
  for (const o of objects) byBucket.set(o.bucket_id, [...(byBucket.get(o.bucket_id) ?? []), o.name]);
  for (const [bucket, names] of byBucket) {
    for (let i = 0; i < names.length; i += 100) {
      const { error: removeError } = await supabase.storage.from(bucket).remove(names.slice(i, i + 100));
      if (removeError) throw removeError;
    }
  }
  const { error: deleteError } = await supabase.rpc("delete_my_account");
  if (deleteError) throw deleteError;
}

/**
 * "Excluir conta" (Perfil, section 7.11): she types EXCLUIR, then the code sent to her e-mail. The
 * server deletes only right after that code (delete_my_account), so a device left signed in can't.
 */
export function DeleteAccountSheet({
  open,
  onClose,
  onExport,
}: {
  open: boolean;
  onClose: () => void;
  /** "Exportar meus dados" first. */
  onExport: () => void;
}) {
  const { user, signOut } = useAuth();
  const email = user?.email ?? null;
  const [step, setStep] = useState<"confirmar" | "codigo">("confirmar");
  const [word, setWord] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const close = () => {
    if (busy) return;
    setStep("confirmar");
    setWord("");
    setCode("");
    setError(undefined);
    onClose();
  };

  async function sendCode() {
    if (!email) return;
    setBusy(true);
    setError(undefined);
    const { error: otpError } = await getSupabase().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    setBusy(false);
    if (otpError) {
      setError(friendlyError(otpError, "Não foi possível enviar o código. Tente de novo."));
      return;
    }
    setStep("codigo");
    setCode("");
    setCooldown(RESEND_SECONDS);
  }

  async function deleteNow(event?: FormEvent) {
    event?.preventDefault();
    if (!email) return;
    const token = cleanOtpInput(code);
    if (!isValidOtp(token)) {
      setError("Digite todos os números do código que chegou no e-mail.");
      return;
    }
    setBusy(true);
    setError(undefined);
    // A new sign-in with the code: the server sees it in the session and only then deletes.
    const { error: verifyError } = await getSupabase().auth.verifyOtp({ email, token, type: "email" });
    if (verifyError) {
      setBusy(false);
      setError(friendlyError(verifyError));
      return;
    }
    try {
      await deleteEverything();
    } catch (deleteError) {
      setBusy(false);
      const refusal = deleteRefusal((deleteError as { code?: string }).code);
      setError(refusal ?? friendlyError(deleteError, "Não foi possível excluir a conta. Tente de novo."));
      return;
    }
    toast({ title: "Sua conta foi excluída", description: "Obrigado por ter estudado com o Lanima.", tone: "success" });
    // The session is gone on the server: this erases the device's copy and goes to /entrar.
    await signOut();
  }

  const masked = email ? maskEmail(email) : "seu e-mail";
  const deleteButton = "border-danger text-danger-text hover:bg-surface-alt";

  return (
    <Sheet
      open={open}
      onClose={close}
      title={step === "confirmar" ? "Excluir sua conta?" : "Digite o código"}
      description={
        step === "confirmar"
          ? "Isso não pode ser desfeito."
          : `Mandamos o código para ${masked}. Se não chegar, olhe o spam.`
      }
      footer={
        step === "confirmar" ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button
              variant="secondary"
              className={deleteButton}
              disabled={!isDeleteWord(word) || busy || !email}
              onClick={() => void sendCode()}
            >
              {busy ? "Enviando…" : "Enviar código"}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Button
              variant="secondary"
              className={deleteButton}
              disabled={busy}
              onClick={() => void deleteNow()}
              icon={Trash2}
            >
              {busy ? "Excluindo…" : "Excluir minha conta"}
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancelar
            </Button>
          </div>
        )
      }
    >
      {step === "confirmar" ? (
        <div className="flex flex-col gap-4">
          <ul className="m-0 flex list-none flex-col gap-2.5 rounded-lg bg-exam-tint px-4 py-3.5 text-sm leading-5 text-fg">
            {LOSSES.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <Trash2 aria-hidden size={18} strokeWidth={1.75} className="mt-px shrink-0 text-danger-text" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="type-body m-0 text-fg-2">
            Quer guardar uma cópia antes?{" "}
            <button
              type="button"
              onClick={onExport}
              data-target-exempt="inside a sentence, like a link in the text (WCAG 2.5.8 inline)"
              className="inline font-semibold text-accent underline underline-offset-2"
            >
              Exportar meus dados
            </button>
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isDeleteWord(word)) void sendCode();
            }}
            noValidate
          >
            <Field
              label={`Para confirmar, digite ${DELETE_WORD}`}
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              hint={email ? `Depois, mandamos um código de confirmação para ${masked}.` : undefined}
              error={error ?? (email ? undefined : "Sua conta não tem e-mail para receber o código.")}
            />
          </form>
        </div>
      ) : (
        <form
          onSubmit={(e) => void deleteNow(e)}
          aria-label="Código de confirmação"
          className="flex flex-col gap-3"
          noValidate
        >
          <Field
            label="Código do e-mail"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(cleanOtpInput(e.target.value))}
            error={error}
            className="[&_input]:h-12 [&_input]:text-lg [&_input]:tracking-[4px]"
            autoFocus
          />
          <Button
            variant="ghost"
            className="self-start"
            disabled={busy || cooldown > 0}
            onClick={() => void sendCode()}
          >
            {cooldown > 0 ? `Reenviar código em ${cooldown}s` : "Reenviar código"}
          </Button>
        </form>
      )}
    </Sheet>
  );
}
