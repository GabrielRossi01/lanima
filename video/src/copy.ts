/**
 * Every text drawn in the video, in both languages. `Copy` is the shape: a key missing in one of the
 * languages is a type error. `highlight` is the word that gets the marker stroke (section 5); it
 * must appear in `text`.
 */

export type Lang = "pt" | "en";

export interface Caption {
  text: string;
  highlight: string;
}

export interface Copy {
  /** Scene 1: the brand name. */
  brand: string;
  colors: Caption;
  subjects: Caption;
  study: Caption;
  notebook: Caption;
  focus: Caption;
  atlas: Caption;
  group: Caption;
  everywhere: Caption;
  cta: Caption;
  /** The end card's line under the logo. */
  tagline: string;
  /** Labels drawn in the video (not inside the captured screens). */
  labels: {
    reading: (page: number, total: number) => string;
    femur: string;
    you: string;
    themes: { rain: string; lofi: string; deep: string };
  };
}

export const copy: Record<Lang, Copy> = {
  pt: {
    brand: "Lanima",
    colors: {
      text: "Seus estudos de Biomedicina, num lugar só.",
      highlight: "Biomedicina",
    },
    subjects: { text: "Tudo organizado por matéria.", highlight: "organizado" },
    study: { text: "Envie o PDF. Receba resumo e teste.", highlight: "resumo" },
    notebook: { text: "Escreva à mão, como no papel.", highlight: "papel" },
    focus: { text: "Foco com chuva, lo-fi ou silêncio.", highlight: "Foco" },
    atlas: { text: "O corpo humano em camadas.", highlight: "camadas" },
    group: { text: "Estude junto com a turma.", highlight: "junto" },
    everywhere: {
      text: "No tablet, no celular e no computador.",
      highlight: "tablet",
    },
    cta: { text: "Grátis. Instale pelo navegador.", highlight: "Grátis" },
    tagline: "Planner de estudos · Biomedicina",
    labels: {
      reading: (page, total) => `Lendo página ${page} de ${total}…`,
      femur: "Fêmur",
      you: "Você",
      themes: { rain: "Chuva", lofi: "Lo-fi", deep: "Deep Focus" },
    },
  },
  en: {
    brand: "Lanima",
    colors: {
      text: "All your Biomedicine studies, in one place.",
      highlight: "Biomedicine",
    },
    subjects: {
      text: "Every subject, neatly organized.",
      highlight: "organized",
    },
    study: {
      text: "Drop a PDF. Get a summary and a quiz.",
      highlight: "summary",
    },
    notebook: { text: "Handwrite, just like on paper.", highlight: "paper" },
    focus: { text: "Focus with rain, lo-fi or silence.", highlight: "Focus" },
    atlas: { text: "The human body, layer by layer.", highlight: "layer" },
    group: { text: "Study together with your class.", highlight: "together" },
    everywhere: { text: "On tablet, phone and desktop.", highlight: "tablet" },
    cta: { text: "Free. Install it from your browser.", highlight: "Free" },
    tagline: "Biomedicine Study Planner",
    labels: {
      reading: (page, total) => `Reading page ${page} of ${total}…`,
      femur: "Femur",
      you: "You",
      themes: { rain: "Rain", lofi: "Lo-fi", deep: "Deep Focus" },
    },
  },
};
