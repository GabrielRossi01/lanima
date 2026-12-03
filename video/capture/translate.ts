import type { Page } from "@playwright/test";
import { ALLOWED, PATTERNS, WORDS } from "./translations";

/**
 * The English captures (section 4.1): the app has no translation, and it isn't changed for the
 * video. While recording, a script swaps the visible Portuguese texts of the captured screens for
 * English (translations.ts), as they render and whenever they change.
 */
export function translationScript(): string {
  const words = JSON.stringify(WORDS);
  const patterns = JSON.stringify(
    PATTERNS.map(([re, en]) => [re.source, re.flags, en]),
  );
  return `(() => {
    const words = new Map(Object.entries(${words}));
    const patterns = ${patterns}.map(([s, f, en]) => [new RegExp(s, f), en]);
    const swap = (text) => {
      const trimmed = text.trim();
      if (!trimmed) return text;
      let out = words.get(trimmed);
      if (out === undefined) {
        out = trimmed;
        for (const [re, en] of patterns) out = out.replace(re, en);
        if (out === trimmed) return text;
      }
      return text.replace(trimmed, out);
    };
    // What this script wrote in each text node: never translated twice (a pattern such as the date
    // swap would undo itself, and the observer would loop).
    const written = new WeakMap();
    const fix = (node) => {
      if (written.get(node) === node.nodeValue) return;
      const next = swap(node.nodeValue);
      written.set(node, next);
      if (next !== node.nodeValue) node.nodeValue = next;
    };
    const walk = (root) => {
      const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = it.nextNode(); n; n = it.nextNode()) fix(n);
      const elements = root.querySelectorAll ? root.querySelectorAll("[placeholder]") : [];
      for (const el of elements) {
        const next = swap(el.getAttribute("placeholder"));
        if (next !== el.getAttribute("placeholder")) el.setAttribute("placeholder", next);
      }
    };
    const start = () => {
      walk(document.body);
      new MutationObserver((changes) => {
        for (const c of changes) {
          if (c.type === "characterData") fix(c.target);
          else for (const node of c.addedNodes) {
            if (node.nodeType === 3) fix(node);
            else if (node.nodeType === 1) walk(node);
          }
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    };
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  })();`;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A name in either language (the Portuguese one, or its English swap): for the capture scripts. */
export function either(pt: string, { exact = true } = {}): RegExp {
  const names = [pt, WORDS[pt]].filter(Boolean).map((s) => escape(s!));
  return new RegExp(exact ? `^(${names.join("|")})$` : `(${names.join("|")})`);
}

/**
 * Portuguese left on the screen (section 9: none in the English version): visible lines that have
 * a Portuguese-only letter or one of its common words.
 */
export async function leftoverPortuguese(page: Page): Promise<string[]> {
  const text = await page.evaluate(() => document.body.innerText);
  const portuguese =
    /[ãõçáàâéêíóôú]|\b(de|da|do|das|dos|em|para|com|sem|que|uma|um|não|seu|sua|seus|suas|você|hoje|amanhã|dias?|semana|mês|matérias?|aula|prova|metas?|tópicos?|resumos?|testes?|caderno|página|arquivos?|grupo|início|foco|sair|entrar|por|ou|ao|aos|até|mais|menos|cada|todas|todos|nova|novo|ver|sobre|isto|junto|ossos|tecidos|encerrar|minimizar|chuva|convidar|exportar|armazenamento|fotos|documentos|arquivadas|ordenar|semestre|pódio|questões|nome|ações|e|o|os|aplicar|conceitos|explicar|embaralhar|alternativas|relacionar|compreender|lembrar|analisar|casos|escolher|enviar|criar|gerar|salvar|voltar|configure|escolha|toque|arraste|nesta|neste|nessa|nesse|numa|num|camadas?|estruturas?|aqui|fontes?|marcad[oa]s?|cancelar|desmarcar|enviados?|atual|completo|lendo|salvando|baixando|enviando|fila)\b/i;
  return [...new Set(text.split("\n").map((l) => l.trim()))].filter(
    (l) =>
      l &&
      portuguese.test(ALLOWED.reduce((s, name) => s.replaceAll(name, ""), l)),
  );
}
