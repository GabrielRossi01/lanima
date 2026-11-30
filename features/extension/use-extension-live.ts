"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { getSupabase } from "@/lib/supabase/client";

/** Changes come in bursts (a card dragged, its responsibles saved): read together after this. */
const DEBOUNCE_MS = 800;
const LIVE_KEYS = new Set(["extension-tasks", "extension-assignees", "extension-team", "extension-projects"]);

/**
 * The board live (section 7.8): Supabase Realtime tells this screen when a card, its responsibles
 * or the team of this project change on someone else's device, and they are read again. Hours,
 * photos and the schedule are read again when the screen comes back to the front.
 */
export function useExtensionLive(projectId: string | undefined) {
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!projectId || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Removing a channel takes a moment: a channel being removed (the effect ran again) still gets
    // events, and must not read everything a second time.
    let stopped = false;
    const refresh = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({
          predicate: (q) => LIVE_KEYS.has(String(q.queryKey[0])) && q.queryKey[1] === userId,
        });
      }, DEBOUNCE_MS);
    };
    const filter = `project_id=eq.${projectId}`;
    const supabase = getSupabase();
    const channel = supabase
      .channel(`extensao:${projectId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "extension_tasks", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "extension_task_assignees", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "extension_members", filter }, refresh)
      // What happened between the first read and the subscription being ready is read once then.
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      stopped = true;
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [projectId, userId, queryClient]);
}
