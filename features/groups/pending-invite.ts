"use client";

import { CODE_PATTERN, cleanCode } from "@/lib/groups/model";

/**
 * An invite opened before having an account (or before finishing the onboarding): kept on the
 * device, so the code is already filled in at the end of the onboarding. A group's or an extension
 * project's (codes never repeat between them, the kind only saves a look-up).
 */
const KEY = "lanima:convite";

export type InviteKind = "grupo" | "projeto";
export interface PendingInvite {
  kind: InviteKind;
  code: string;
}

export function savePendingInvite(code: string, kind: InviteKind = "grupo") {
  try {
    localStorage.setItem(KEY, `${kind}:${cleanCode(code)}`);
  } catch {
    // Storage blocked: the code is typed by hand.
  }
}

export function readPendingInvite(): PendingInvite | null {
  try {
    const raw = localStorage.getItem(KEY) ?? "";
    // Before projects had invites, only a group's code was kept, without its kind.
    const [kind, value] = raw.includes(":") ? raw.split(":", 2) : ["grupo", raw];
    const code = cleanCode(value ?? "");
    if (!CODE_PATTERN.test(code) || (kind !== "grupo" && kind !== "projeto")) return null;
    return { kind, code };
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
}
