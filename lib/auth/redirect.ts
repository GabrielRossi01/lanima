export const DEFAULT_AFTER_SIGN_IN = "/inicio";

/**
 * Only same-origin paths are allowed after sign-in ("/perfil", "/materias?x=1").
 * Rejects absolute URLs, protocol-relative "//evil.com" and "/\evil.com".
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return DEFAULT_AFTER_SIGN_IN;
  // An invite (a group's /entrar/BIO-4K2, a project's /entrar/projeto/HIP-7Q3) is where she wants
  // to go back to: it shows signed in too.
  if (/^\/entrar\/(projeto\/)?[A-Za-z0-9-]{1,16}$/.test(raw)) return raw;
  if (["/entrar", "/criar-conta", "/callback"].some((path) => raw.startsWith(path))) return DEFAULT_AFTER_SIGN_IN;
  return raw;
}
