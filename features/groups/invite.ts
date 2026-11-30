"use client";

import { toast } from "@/components/ui/toast";
import { inviteHref } from "@/lib/groups/model";

/** The invite link, absolute (it goes out of the app). */
export function inviteUrl(code: string): string {
  return new URL(inviteHref(code), window.location.origin).toString();
}

/** Copies the code (or the link) and says so. */
export async function copyText(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: done, description: text, tone: "success" });
  } catch {
    toast({ title: "Não foi possível copiar", description: text });
  }
}

/**
 * "Compartilhar link": the system's share sheet with the invite; where there is none, the link is
 * copied instead.
 */
export async function shareInvite(code: string, groupName: string): Promise<void> {
  await shareLink({
    url: inviteUrl(code),
    title: "Convite para o grupo de estudos",
    text: `Entre no meu grupo de estudos “${groupName}” no Lanima. Código: ${code}`,
  });
}

/** The system's share sheet with a link (an invite); where there is none, the link is copied. */
export async function shareLink({ url, title, text }: { url: string; title: string; text: string }): Promise<void> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  await copyText(url, "Link do convite copiado");
}
