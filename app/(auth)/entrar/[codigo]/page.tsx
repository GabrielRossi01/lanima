import type { Metadata } from "next";
import { InviteScreen } from "@/features/groups/invite-screen";

export const metadata: Metadata = { title: "Convite para o grupo" };

// /entrar/BIO-4K2: the link of a group's invite (section 7.10). Signed in or not, it shows the group.
export default function Page() {
  return <InviteScreen />;
}
