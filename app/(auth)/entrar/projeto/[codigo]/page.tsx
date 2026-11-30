import type { Metadata } from "next";
import { ProjectInviteScreen } from "@/features/extension/project-invite-screen";

export const metadata: Metadata = { title: "Convite para o projeto de extensão" };

// /entrar/projeto/HIP-7Q3: the link of an extension project's invite. Signed in or not, it shows the project.
export default function Page() {
  return <ProjectInviteScreen />;
}
