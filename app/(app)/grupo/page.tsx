import type { Metadata } from "next";
import { GroupView } from "@/features/groups/group-view";

export const metadata: Metadata = { title: "Grupo e ranking" };

export default function Page() {
  return <GroupView />;
}
