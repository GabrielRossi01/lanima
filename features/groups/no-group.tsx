"use client";

import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/input";
import { IconTile } from "@/components/ui/icon-tile";
import { toast } from "@/components/ui/toast";
import { codeSchema, groupNameSchema, MAX_MEMBERS, maskCode, POINT_RULES } from "@/lib/groups/model";
import { useOnline } from "@/lib/hooks/use-online";
import { groupError, useCreateGroup, useJoinGroup } from "./queries";

/** "Como ganhar pontos" (section 7.10), here and beside the ranking. */
export function PointRules() {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {POINT_RULES.map((rule) => (
        <li key={rule.label} className="flex items-center justify-between gap-3 text-sm text-fg">
          <span>{rule.label}</span>
          <span className="font-bold text-success-text">+{rule.points}</span>
        </li>
      ))}
    </ul>
  );
}

/** What the group sees of her, and never. */
export function PrivacyNote() {
  return (
    <Card tone="alt">
      <div className="flex items-start gap-3.5">
        <ShieldCheck aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-accent" />
        <div className="flex flex-col gap-1.5">
          <h2 className="m-0 text-base font-semibold text-fg">O que o grupo vê</h2>
          <p className="type-body m-0 text-fg-2">
            Nome, foto, pontos, horas de foco, quantas metas e testes você concluiu e a sequência. Nunca notas, resumos,
            questões, arquivos, notas dos testes ou o nome das metas. Em Perfil, “Aparecer no ranking” esconde você
            quando quiser.
          </p>
        </div>
      </div>
    </Card>
  );
}

/** Grupo e ranking without a group (approved drawing): create one, or join with a code. */
export function NoGroup() {
  const online = useOnline();
  const create = useCreateGroup();
  const join = useJoinGroup();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();

  async function submitCreate(event: FormEvent) {
    event.preventDefault();
    const parsed = groupNameSchema.safeParse(name);
    if (!parsed.success) return setNameError(parsed.error.issues[0]?.message);
    try {
      const group = await create.mutateAsync(parsed.data);
      toast({
        title: "Grupo criado",
        description: `Convide a turma com o código ${group.invite_code}.`,
        tone: "success",
      });
    } catch (error) {
      setNameError(groupError(error));
    }
  }

  async function submitJoin(event: FormEvent) {
    event.preventDefault();
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) return setCodeError(parsed.error.issues[0]?.message);
    try {
      const joined = await join.mutateAsync({ code: parsed.data });
      if (!joined) return setCodeError("Nenhum grupo com este código. Confira com quem convidou você.");
      toast({ title: "Você entrou no grupo", tone: "success" });
    } catch (error) {
      setCodeError(groupError(error));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {!online && (
        <p role="status" className="type-caption m-0 text-fg-2">
          Sem internet: para criar ou entrar num grupo, conecte-se.
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card className="gap-3.5">
          <IconTile icon={UserPlus} size={48} />
          <div>
            <h2 className="m-0 text-lg font-semibold text-fg">Criar um grupo</h2>
            <p className="type-body mt-1 mb-0 text-fg-2">
              Você recebe um código para convidar a turma. Até {MAX_MEMBERS} pessoas.
            </p>
          </div>
          <form onSubmit={submitCreate} className="flex flex-col gap-3.5" noValidate>
            <Field
              label="Nome do grupo"
              placeholder="Ex.: Biomedicina · 3º semestre"
              value={name}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(undefined);
              }}
              error={nameError}
            />
            <Button type="submit" className="self-start" disabled={!online || create.isPending}>
              {create.isPending ? "Criando…" : "Criar grupo"}
            </Button>
          </form>
        </Card>

        <Card className="gap-3.5">
          <IconTile icon={LogIn} size={48} />
          <div>
            <h2 className="m-0 text-lg font-semibold text-fg">Entrar com código</h2>
            <p className="type-body mt-1 mb-0 text-fg-2">
              Peça o código a quem criou o grupo, ou abra o link do convite.
            </p>
          </div>
          <form onSubmit={submitJoin} className="flex flex-col gap-3.5" noValidate>
            <Field
              label="Código do grupo"
              placeholder="Ex.: BIO-4K2"
              value={code}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setCode(maskCode(e.target.value));
                setCodeError(undefined);
              }}
              error={codeError}
              // The code itself big and spaced; the example in plain text, so it doesn't look typed.
              className="[&_input]:text-lg [&_input]:font-bold [&_input]:tracking-[3px] [&_input]:placeholder:text-sm [&_input]:placeholder:font-normal [&_input]:placeholder:tracking-normal"
            />
            <Button type="submit" variant="secondary" className="self-start" disabled={!online || join.isPending}>
              {join.isPending ? "Entrando…" : "Entrar no grupo"}
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader title="Como ganhar pontos" />
          <PointRules />
        </Card>
        <PrivacyNote />
      </div>
    </div>
  );
}
