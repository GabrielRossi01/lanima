"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import {
  type ActivityRow,
  groupErrorMessage,
  type GroupMember,
  type LeaderboardRow,
  type MyGroup,
  type Period,
} from "@/lib/groups/model";
import { getSupabase } from "@/lib/supabase/client";
import { DataError, friendlyError } from "@/lib/supabase/errors";
import type { Database } from "@/lib/supabase/database.types";

type Functions = Database["public"]["Functions"];

/**
 * The study group (section 7.10): everything comes from the database's functions, which return
 * only what the group may see. Kept in the persisted cache (the screen opens offline, marked so).
 */

export const groupKey = (userId: string | undefined) => ["group", userId] as const;
export const membersKey = (userId: string | undefined) => ["group-members", userId] as const;
export const rankingKey = (userId: string | undefined, groupId: string, period: Period) =>
  ["group-ranking", userId, groupId, period] as const;
export const activityKey = (userId: string | undefined) => ["group-activity", userId] as const;

type GroupPreview = Functions["group_preview"]["Returns"][number];
export type PreviewState =
  { status: "loading" } | { status: "failed" } | { status: "done"; group: GroupPreview | null };

/**
 * The invite page: the group's name and size (signed out too), and initials when signed in. Read
 * once, outside the query cache: signed out, AuthProvider clears that cache (once the session is
 * known and once the saved lists are restored), and a read caught in it never finished.
 */
export function useGroupPreview(code: string, ready: boolean, signedIn: boolean, attempt: number) {
  const key = `${code}|${signedIn}|${attempt}`;
  const [result, setResult] = useState<{ key: string; state: PreviewState } | null>(null);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    void getSupabase()
      .rpc("group_preview", { p_code: code })
      .then(({ data, error }) => {
        if (!live) return;
        setResult({ key, state: error ? { status: "failed" } : { status: "done", group: data?.[0] ?? null } });
      });
    return () => {
      live = false;
    };
  }, [code, ready, key]);
  return result?.key === key ? result.state : ({ status: "loading" } as const);
}

/** The group's feed, newest first. */
export function useGroupActivity(enabled: boolean) {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: activityKey(userId),
    enabled: Boolean(userId) && enabled,
    queryFn: async (): Promise<ActivityRow[]> => check(await getSupabase().rpc("group_activity", { p_limit: 20 })),
  });
}

function check<T>(result: { data: T | null; error: { message: string; code?: string } | null; status: number }): T {
  if (result.error) throw new DataError(result.error.message, { status: result.status, code: result.error.code });
  return result.data as T;
}

/** A group error said plainly (already in a group, full, too many wrong codes), else the usual one. */
export function groupError(error: unknown): string {
  const code = error instanceof DataError ? error.code : undefined;
  return groupErrorMessage(code) ?? friendlyError(error);
}

function useUserId() {
  return useAuth().user?.id;
}

/** Her group, or null when she has none. */
export function useMyGroup() {
  const userId = useUserId();
  return useQuery({
    queryKey: groupKey(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<MyGroup | null> => check(await getSupabase().rpc("my_group"))[0] ?? null,
  });
}

/** The group's ranking for a period, best first (her own line included, even hidden). */
export function useLeaderboard(groupId: string | undefined, period: Period) {
  const userId = useUserId();
  return useQuery({
    queryKey: rankingKey(userId, groupId ?? "", period),
    enabled: Boolean(userId && groupId),
    queryFn: async (): Promise<LeaderboardRow[]> =>
      check(await getSupabase().rpc("group_leaderboard", { p_group: groupId!, p_period: period })),
  });
}

export function useGroupMembers(enabled: boolean) {
  const userId = useUserId();
  return useQuery({
    queryKey: membersKey(userId),
    enabled: Boolean(userId) && enabled,
    queryFn: async (): Promise<GroupMember[]> => check(await getSupabase().rpc("my_group_members")),
  });
}

function useGroupMutation<TVars, TResult>(run: (vars: TVars) => Promise<TResult>) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Anything about the group may have changed: the group, its people, its ranking and feed.
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: (q) => String(q.queryKey[0]).startsWith("group") && q.queryKey[1] === userId,
      }),
  });
}

export function useCreateGroup() {
  return useGroupMutation(async (name: string) => check(await getSupabase().rpc("create_group", { p_name: name }))[0]);
}

/** Joins by code; null when no group has it. `switchGroup`: leaving the current one first. */
export function useJoinGroup() {
  return useGroupMutation(
    async ({ code, switchGroup = false }: { code: string; switchGroup?: boolean }): Promise<string | null> =>
      check(await getSupabase().rpc("join_group", { p_code: code, p_switch: switchGroup })),
  );
}

export function useLeaveGroup() {
  return useGroupMutation(async () => check(await getSupabase().rpc("leave_group")));
}

export function useRenameGroup() {
  return useGroupMutation(async (name: string) => check(await getSupabase().rpc("rename_group", { p_name: name })));
}

export function useRenewCode() {
  return useGroupMutation(async () => check(await getSupabase().rpc("renew_invite_code")));
}

export function useRemoveMember() {
  return useGroupMutation(async (userId: string) =>
    check(await getSupabase().rpc("remove_group_member", { p_user: userId })),
  );
}
