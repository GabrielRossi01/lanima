"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { formatMinutes } from "@/lib/extension/model";
import { loadOutbox, onQueued, sendOutbox } from "./outbox";
import { hoursKey, photosKey } from "./queries";

/** A send that failed while online (a blip, a server error) is tried again after this. */
const RETRY_MS = 30_000;

/**
 * Sends the extension project's queue (hours registered offline) anywhere in the app: when
 * something is queued, when the network comes back, and when she returns to the app. Mounted once
 * in each signed-in layout.
 */
export function ExtensionOutboxWatcher() {
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    loadOutbox(userId);
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      clearTimeout(retry);
      if (!navigator.onLine || stopped) return;
      const result = await sendOutbox(userId);
      if (stopped) return;
      if (result.sent > 0 || result.refused.length > 0) {
        void queryClient.invalidateQueries({ queryKey: hoursKey(userId) });
        void queryClient.invalidateQueries({ queryKey: photosKey(userId) });
      }
      for (const item of result.refused) {
        toast(
          item.kind === "hours"
            ? {
                title: "Um registro de horas não foi aceito",
                description: `${formatMinutes(item.hours.minutes)} de “${item.hours.activity}”: o projeto pode ter sido excluído, ou você não está mais na equipe.`,
                tone: "danger",
              }
            : {
                title: "Uma foto não foi aceita",
                description: "O projeto pode ter sido excluído, ou você não está mais na equipe.",
                tone: "danger",
              },
        );
      }
      if (result.quotaFull) {
        toast({
          title: "Seu espaço de 250 MB acabou",
          description: "As fotos na fila ficam neste aparelho. Libere espaço em Arquivos para enviá-las.",
          tone: "danger",
        });
      }
      if (result.offline && navigator.onLine) retry = setTimeout(() => void run(), RETRY_MS);
    };

    const stop = onQueued((who) => {
      if (who === userId) void run();
    });
    const onOnline = () => void run();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void run();
    };
    void run();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      clearTimeout(retry);
      stop();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId, queryClient]);

  return null;
}
