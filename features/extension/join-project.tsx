"use client";

import { LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { codeSchema, maskCode } from "@/lib/groups/model";
import { teamError, useJoinProject } from "./queries";

/** "Entrar com código": joins a team by the code someone shared (typed any way). */
export function JoinProjectForm({ online, onJoined }: { online: boolean; onJoined: (projectId: string) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const join = useJoinProject();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    try {
      const id = await join.mutateAsync(parsed.data);
      if (!id) {
        setError("Nenhum projeto com este código. Confira com quem convidou você.");
        return;
      }
      setCode("");
      toast({ title: "Você entrou na equipe", tone: "success" });
      onJoined(id);
    } catch (failure) {
      setError(teamError(failure));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex w-full flex-col gap-2.5">
      <Field
        label="Código do projeto"
        placeholder="Ex.: HIP-7Q3"
        value={code}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setCode(maskCode(e.target.value));
          setError(undefined);
        }}
        error={error}
        hint={online ? "Peça o código a quem coordena o projeto." : "Para entrar, conecte-se à internet."}
      />
      <Button type="submit" variant="secondary" icon={LogIn} disabled={!online || join.isPending}>
        {join.isPending ? "Entrando…" : "Entrar com código"}
      </Button>
    </form>
  );
}
