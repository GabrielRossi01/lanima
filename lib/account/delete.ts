/**
 * "Excluir conta" (section 7.11): the word she types, the e-mail shown while hiding most of it, and
 * what the server's refusals mean. Pure: features/profile/delete-sheet.tsx does the calls.
 */

export const DELETE_WORD = "EXCLUIR";

/** "EXCLUIR", "excluir " (an iPad capitalizes as it likes): the word, whatever its case. */
export function isDeleteWord(text: string): boolean {
  return text.trim().toUpperCase() === DELETE_WORD;
}

/** "ma•••@gmail.com": enough to recognize her e-mail on a shared screen, not to read it. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "seu e-mail";
  const local = email.slice(0, at);
  return `${local.slice(0, Math.min(2, local.length - 1) || 1)}•••${email.slice(at)}`;
}

/** The server's refusals of delete_my_account (migration 20261201000001_delete_account.sql). */
export function deleteRefusal(code: string | undefined): string | null {
  if (code === "LQ030") return "O código expirou. Peça um novo e confirme de novo.";
  if (code === "LQ031") return "Alguns arquivos não foram apagados. Tente de novo.";
  return null;
}
