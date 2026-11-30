"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { getSupabase } from "@/lib/supabase/client";

/** Changes arrive in bursts (a few goals checked at once): they are read together after this. */
const DEBOUNCE_MS = 1500;
const GROUP_KEYS = new Set(["group", "group-members", "group-ranking", "group-activity"]);

/**
 * The ranking live (section 7.10): Supabase Realtime tells this screen when the group's feed or its
 * people change, and the group's lists are read again. The feed is written by the server for
 * everything that scores, so it stands for focus, goals and tests (the group can't read those
 * tables, and so can't listen to them either).
 */
export function useGroupLive(groupId: string | undefined) {
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!groupId || !userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Removing a channel takes a moment: a channel being removed (the effect ran again) still gets
    // events, and must not read everything a second time.
    let stopped = false;
    const refresh = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({
          predicate: (q) => GROUP_KEYS.has(String(q.queryKey[0])) && q.queryKey[1] === userId,
        });
      }, DEBOUNCE_MS);
    };
    const supabase = getSupabase();
    const channel = supabase
      .channel(`grupo:${groupId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "activity_events", filter: `group_id=eq.${groupId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` },
        refresh,
      )
      // What happened between the first read and the subscription being ready is read once then.
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      stopped = true;
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [groupId, userId, queryClient]);
}
