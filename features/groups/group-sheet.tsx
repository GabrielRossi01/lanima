"use client";

import { Copy, LogOut, UserMinus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/input";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useAvatarUrl } from "@/features/profile/queries";
import { avatarColor, groupNameSchema, MAX_MEMBERS, type GroupMember, type MyGroup } from "@/lib/groups/model";
import { useOnline } from "@/lib/hooks/use-online";
import { copyText } from "./invite";
import { groupError, useGroupMembers, useLeaveGroup, useRemoveMember, useRenameGroup, useRenewCode } from "./queries";

const sinceFormat = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" });

/** A person's photo (a signed URL, readable by the group), or the initials on their pastel. */
export function MemberAvatar({
  name,
  path,
  userId,
  me = false,
  size = 40,
  className,
}: {
  name: string;
  path: string | null;
  userId: string;
  me?: boolean;
  size?: 32 | 40 | 48 | 64 | 96;
  className?: string;
}) {
  const url = useAvatarUrl(path).data;
  return (
    <Avatar
      name={name || "Sem nome"}
      src={url}
      size={size}
      color={me ? "brand" : avatarColor(userId)}
      className={className}
    />
  );
}

type Confirm = { kind: "sair" } | { kind: "remover"; member: GroupMember } | { kind: "codigo" } | null;

/**
 * "Grupo" (approved drawing): its people, and for the admin the name, a new code and removing
 * someone. "Sair do grupo" for everyone.
 */
export function GroupSheet({ open, onClose, group }: { open: boolean; onClose: () => void; group: MyGroup }) {
  const online = useOnline();
  const members = useGroupMembers(open);
  const rename = useRenameGroup();
  const renew = useRenewCode();
  const remove = useRemoveMember();
  const leave = useLeaveGroup();
  const [name, setName] = useState(group.name);
  const [nameError, setNameError] = useState<string | undefined>();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setName(group.name);
      setNameError(undefined);
    }
  }

  const list = members.data ?? [];
  const admin = list.find((m) => m.is_admin);
  const heir = list.filter((m) => !m.is_me)[0];

  async function saveName(event: FormEvent) {
    event.preventDefault();
    const parsed = groupNameSchema.safeParse(name);
    if (!parsed.success) return setNameError(parsed.error.issues[0]?.message);
    try {
      await rename.mutateAsync(parsed.data);
      toast({ title: "Nome do grupo salvo", tone: "success" });
    } catch (error) {
      setNameError(groupError(error));
    }
  }

  async function confirmed() {
    const current = confirm;
    setConfirm(null);
    if (!current) return;
    try {
      if (current.kind === "codigo") {
        const code = await renew.mutateAsync();
        toast({ title: "Código novo", description: `${code}. O antigo não funciona mais.`, tone: "success" });
      } else if (current.kind === "remover") {
        await remove.mutateAsync(current.member.user_id);
        toast({ title: `${current.member.name || "A pessoa"} saiu do grupo` });
      } else {
        await leave.mutateAsync();
        onClose();
        toast({ title: "Você saiu do grupo" });
      }
    } catch (error) {
      toast({ title: "Não foi possível", description: groupError(error), tone: "danger" });
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Grupo"
      description={
        group.is_admin ? "Você administra este grupo." : admin ? `Administrado por ${admin.name}.` : undefined
      }
      side="right"
      className="md:w-[440px]"
      footer={
        <div className="flex w-full flex-col items-start gap-1">
          <Button
            variant="ghost"
            icon={LogOut}
            onClick={() => setConfirm({ kind: "sair" })}
            disabled={!online}
            className="text-danger-text"
          >
            Sair do grupo
          </Button>
          {group.is_admin && heir && (
            <span className="type-caption text-fg-2">
              Se você sair, {heir.name || "a pessoa mais antiga"} passa a administrar.
            </span>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {!online && (
          <p role="status" className="type-caption m-0 text-fg-2">
            Sem internet: o grupo muda quando a conexão voltar.
          </p>
        )}
        {group.is_admin && (
          <form onSubmit={saveName} className="flex items-end gap-2.5" noValidate>
            <Field
              label="Nome do grupo"
              value={name}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(undefined);
              }}
              error={nameError}
              className="flex-1"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={!online || rename.isPending || name.trim() === group.name}
            >
              Salvar
            </Button>
          </form>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-fg">Código de convite</span>
          <div className="flex items-center gap-2">
            <span className="flex h-12 flex-1 items-center justify-center rounded-md bg-surface-alt text-lg font-bold tracking-[3px] text-accent">
              {group.invite_code}
            </span>
            <IconButton
              icon={Copy}
              label="Copiar código"
              onClick={() => void copyText(group.invite_code, "Código copiado")}
            />
          </div>
          {group.is_admin && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-caption text-fg-2">Um código novo faz o antigo parar de funcionar.</span>
              <Button variant="ghost" size="s" onClick={() => setConfirm({ kind: "codigo" })} disabled={!online}>
                Gerar código novo
              </Button>
            </div>
          )}
        </div>

        <section aria-label="Participantes" className="flex flex-col gap-1 border-t border-line pt-3">
          <h3 className="m-0 text-sm font-semibold text-fg">
            Participantes{" "}
            <span className="font-medium text-fg-2">
              · {group.member_count} de {MAX_MEMBERS}
            </span>
          </h3>
          {members.isPending ? (
            <div aria-busy className="h-24 animate-pulse rounded-md bg-surface-alt motion-reduce:animate-none" />
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {list.map((member) => (
                <li key={member.user_id} className="flex min-h-13 items-center gap-3 py-1">
                  <MemberAvatar
                    name={member.name}
                    path={member.avatar_path}
                    userId={member.user_id}
                    me={member.is_me}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold text-fg">{member.name || "Sem nome"}</span>
                    <span className="text-xs text-fg-2">
                      {[
                        member.is_me && "Você",
                        member.is_admin && "administra",
                        !member.is_me && `desde ${sinceFormat.format(new Date(member.joined_at))}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {group.is_admin && !member.is_me && (
                    <IconButton
                      icon={UserMinus}
                      label={`Remover ${member.name || "esta pessoa"} do grupo`}
                      variant="ghost"
                      disabled={!online}
                      onClick={() => setConfirm({ kind: "remover", member })}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === "sair"
            ? "Sair do grupo?"
            : confirm?.kind === "remover"
              ? `Remover ${confirm.member.name || "esta pessoa"}?`
              : "Gerar um código novo?"
        }
        description={
          confirm?.kind === "sair"
            ? "Seus pontos continuam seus. O grupo deixa de ver o que você fez, e você pode entrar de novo com o código."
            : confirm?.kind === "remover"
              ? "A pessoa sai do ranking e do feed do grupo. Ela pode voltar com o código."
              : "Quem ainda não entrou vai precisar do código novo."
        }
        confirmLabel={
          confirm?.kind === "sair" ? "Sair do grupo" : confirm?.kind === "remover" ? "Remover" : "Gerar código"
        }
        danger={confirm?.kind !== "codigo"}
        onConfirm={() => void confirmed()}
        onClose={() => setConfirm(null)}
      />
    </Sheet>
  );
}
