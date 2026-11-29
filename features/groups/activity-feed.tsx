"use client";

import { Card, CardHeader } from "@/components/ui/card";
import { activityText, timeAgo } from "@/lib/groups/model";
import { useNow } from "@/lib/hooks/use-now";
import { MemberAvatar } from "./group-sheet";
import { useGroupActivity } from "./queries";

/**
 * "Atividade" (Ranking.html): "Júlia fez 2h de foco em Bioquímica · há 20 min". Only what scores, in
 * a few words: never a goal's title or a test's score (the server writes it so).
 */
export function ActivityFeed({ className }: { className?: string }) {
  const now = useNow();
  const feed = useGroupActivity(true);
  const items = feed.data ?? [];
  return (
    <Card padding="compact" className={className}>
      <CardHeader title="Atividade" />
      {!feed.data ? (
        <div aria-busy className="h-24 animate-pulse rounded-md bg-surface-alt motion-reduce:animate-none" />
      ) : items.length === 0 ? (
        <p className="type-caption m-0 text-fg-2">Nada por aqui ainda. Quando alguém estudar, aparece aqui.</p>
      ) : (
        <ul aria-label="Atividade do grupo" className="m-0 flex list-none flex-col gap-3 p-0">
          {items.slice(0, 8).map((item) => (
            <li key={item.id} className="flex items-start gap-2.5">
              <MemberAvatar name={item.name} path={item.avatar_path} userId={item.user_id} me={item.is_me} size={32} />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm text-fg">
                  <strong className="font-semibold">{item.is_me ? "Você" : item.name || "Alguém"}</strong>{" "}
                  {activityText(item.kind, item.payload)}
                </span>
                {now && <span className="text-xs text-fg-2">{timeAgo(item.at, now)}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
