"use client";

import { CODE_PATTERN, cleanCode } from "@/lib/groups/model";

/**
 * An invite opened before having an account (or before finishing the onboarding): kept on the
 * device, so the code is already filled in at the end of the onboarding.
 */
const KEY = "lanima:convite";

export function savePendingInvite(code: string) {
  try {
    localStorage.setItem(KEY, cleanCode(code));
  } catch {
    // Storage blocked: the code is typed by hand.
  }
}

export function readPendingInvite(): string {
  try {
    const code = cleanCode(localStorage.getItem(KEY) ?? "");
    return CODE_PATTERN.test(code) ? code : "";
  } catch {
    return "";
  }
}

export function clearPendingInvite() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
}
