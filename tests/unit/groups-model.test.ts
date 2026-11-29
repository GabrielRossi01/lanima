import { describe, expect, it } from "vitest";
import {
  activityText,
  cleanCode,
  codeSchema,
  gapToFirst,
  groupErrorMessage,
  groupNameSchema,
  initialsOf,
  inviteHref,
  maskCode,
  rankingDetail,
  timeAgo,
} from "@/lib/groups/model";

describe("grupo: código de convite", () => {
  it("aceita o código digitado de qualquer jeito", () => {
    expect(cleanCode("bio 4k2")).toBe("BIO-4K2");
    expect(cleanCode("BIO4K2")).toBe("BIO-4K2");
    expect(cleanCode(" bio-4k2 ")).toBe("BIO-4K2");
    expect(codeSchema.safeParse("bio4k2").data).toBe("BIO-4K2");
    expect(codeSchema.safeParse("BIO-4K").success).toBe(false);
  });

  it("forma o código enquanto se digita", () => {
    expect(maskCode("b")).toBe("B");
    expect(maskCode("bio4")).toBe("BIO-4");
    expect(maskCode("bio-4k2x")).toBe("BIO-4K2");
  });

  it("o link do convite", () => {
    expect(inviteHref("BIO-4K2")).toBe("/entrar/BIO-4K2");
  });

  it("um grupo tem nome", () => {
    expect(groupNameSchema.safeParse("  ").success).toBe(false);
    expect(groupNameSchema.safeParse("Biomedicina 3º semestre").success).toBe(true);
  });
});

describe("grupo: ranking e atividade", () => {
  it("quanto falta para o 1º", () => {
    const rows = [
      { points: 1240, is_me: false },
      { points: 1070, is_me: true },
    ];
    expect(gapToFirst(rows)).toBe("Faltam 170 pts para o 1º");
    expect(gapToFirst([{ points: 50, is_me: true }])).toBeNull();
    expect(
      gapToFirst([
        { points: 50, is_me: false },
        { points: 50, is_me: true },
      ]),
    ).toBeNull();
  });

  it("a linha de cada pessoa", () => {
    expect(rankingDetail({ streak: 3, goals: 18, tests: 1, focus_minutes: 1440 })).toBe(
      "3 dias seguidos · 18 metas · 1 teste · 24h de foco",
    );
  });

  it("as frases do feed, sem nada privado", () => {
    expect(activityText("foco", { minutes: 120, subject: "Bioquímica" })).toBe("fez 2h de foco em Bioquímica");
    expect(activityText("foco", { minutes: 45 })).toBe("fez 45m de foco");
    expect(activityText("metas", { count: 3 })).toBe("concluiu 3 metas");
    expect(activityText("metas", { count: 1 })).toBe("concluiu 1 meta");
    expect(activityText("teste", { subject: "Anatomia" })).toBe("concluiu um teste de Anatomia");
    expect(activityText("sequencia", { days: 5 })).toBe("está há 5 dias seguidos");
    expect(activityText("entrou", {})).toBe("entrou no grupo");
  });

  it("há quanto tempo", () => {
    const now = new Date("2026-11-29T15:00:00Z");
    expect(timeAgo("2026-11-29T14:59:40Z", now)).toBe("agora");
    expect(timeAgo("2026-11-29T14:40:00Z", now)).toBe("há 20 min");
    expect(timeAgo("2026-11-29T14:00:00Z", now)).toBe("há 1 h");
    expect(timeAgo("2026-11-28T12:00:00Z", now)).toBe("ontem");
    expect(timeAgo("2026-11-26T12:00:00Z", now)).toBe("há 3 dias");
  });

  it("iniciais e mensagens de erro", () => {
    expect(initialsOf("Maria")).toBe("MA");
    expect(initialsOf("Júlia Lima")).toBe("JL");
    expect(groupErrorMessage("LQ022")).toContain("30 pessoas");
    expect(groupErrorMessage("XX")).toBeNull();
  });
});
