/** A project of the extension, opened on a tab (the search and Início link to it). */
export function extensionHref(
  projectId: string,
  tab?: "quadro" | "galeria" | "cronograma" | "documentos" | "equipe",
): string {
  const params = new URLSearchParams({ projeto: projectId });
  if (tab && tab !== "quadro") params.set("aba", tab);
  return `/extensao?${params}`;
}
