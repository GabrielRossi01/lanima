"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { InstallSheet } from "@/components/layout/install-entry";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { type Profile } from "@/lib/profile/profile";
import { currentSubscription, enablePush, pushSupport, saveSubscription, type PushSupport } from "@/lib/push/client";
import { isIOSSafari } from "@/lib/pwa/platform";
import { friendlyError } from "@/lib/supabase/errors";
import { useUpdateProfile } from "./queries";

/** What this device can do: read once it is in the browser (permission, subscription). */
type DeviceState = "lendo" | PushSupport | "bloqueadas" | "desligadas" | "ativas";

const CHOICES = [
  {
    key: "notify_study",
    label: "Lembrete de estudo",
    description: "Tópicos para revisar · às 8h",
  },
  { key: "notify_assessments", label: "Provas e entregas", description: "3 dias e 1 dia antes · às 8h" },
  { key: "notify_group", label: "Atividade do grupo", description: "Quando alguém passar você no ranking · às 20h" },
] as const;

async function readDevice(): Promise<DeviceState> {
  const support = pushSupport();
  if (support !== "ok") return support;
  if (Notification.permission === "denied") return "bloqueadas";
  if (Notification.permission !== "granted") return "desligadas";
  const subscription = await currentSubscription();
  if (!subscription) return "desligadas";
  // The browser keeps one subscription: make sure it is hers (another account may have used it).
  await saveSubscription(subscription).catch(() => {});
  return "ativas";
}

/**
 * Perfil › Notificações (Perfil.html): her three choices, for every device, and turning them on
 * for this one. Optional: the app works the same without them (section 2).
 */
export function NotificationsCard({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const [device, setDevice] = useState<DeviceState>("lendo");
  const [busy, setBusy] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    void readDevice().then((state) => alive && setDevice(state));
    return () => {
      alive = false;
    };
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const outcome = await enablePush();
      if (outcome === "ativado") setDevice("ativas");
      else if (outcome === "negado") setDevice(Notification.permission === "denied" ? "bloqueadas" : "desligadas");
      else toast({ title: "As notificações ainda não estão disponíveis", tone: "danger" });
    } catch (error) {
      toast({ title: "Não foi possível ativar", description: friendlyError(error), tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  const on = device === "ativas";
  const otherBrowser =
    typeof navigator !== "undefined" &&
    !isIOSSafari({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints });

  return (
    <Card padding="compact" className="gap-1.5">
      <CardHeader title="Notificações" />
      {on && (
        <p className="m-0 mb-1 inline-flex items-center gap-1.5 text-[13px] text-success-text">
          <Check aria-hidden size={16} strokeWidth={2} />
          Ativas neste aparelho
        </p>
      )}
      {device === "desligadas" && (
        <div className="flex flex-col gap-2.5 pb-1">
          <p className="m-0 text-[13px] leading-[19px] text-fg-2">
            Receba avisos de provas, revisões e do grupo. O navegador vai pedir sua permissão.
          </p>
          <Button size="s" className="self-start" onClick={() => void enable()} disabled={busy}>
            {busy ? "Ativando…" : "Ativar notificações"}
          </Button>
        </div>
      )}
      {device === "ios-install" && (
        <div className="flex flex-col gap-2.5 pb-1">
          <p className="m-0 text-[13px] leading-[19px] text-fg-2">
            No iPhone e no iPad, os avisos só chegam com o Lanima na tela de início (iOS 16.4 ou mais recente).
          </p>
          <Button variant="secondary" size="s" className="self-start" onClick={() => setInstallOpen(true)}>
            Como instalar
          </Button>
          <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} otherBrowser={otherBrowser} />
        </div>
      )}
      {device === "bloqueadas" && (
        <p className="m-0 pb-1 text-[13px] leading-[19px] text-danger-text">
          As notificações do Lanima estão bloqueadas neste aparelho. Libere nas configurações do navegador e volte aqui.
        </p>
      )}
      {device === "unsupported" && (
        <p className="m-0 pb-1 text-[13px] leading-[19px] text-fg-2">
          Este navegador não recebe notificações. O Lanima funciona igual sem elas.
        </p>
      )}
      {CHOICES.map((choice) => (
        <Switch
          key={choice.key}
          checked={profile[choice.key]}
          disabled={!on}
          onChange={(checked) =>
            update.mutate(
              { [choice.key]: checked },
              {
                onError: (error) =>
                  toast({ title: "Não foi possível salvar", description: friendlyError(error), tone: "danger" }),
              },
            )
          }
          label={choice.label}
          description={choice.description}
          className="min-h-14"
        />
      ))}
      {on && (
        <p className="m-0 mt-1 text-xs leading-[18px] text-fg-2">
          Os avisos chegam às 8h e às 20h. O Lanima funciona igual sem eles.
        </p>
      )}
    </Card>
  );
}
