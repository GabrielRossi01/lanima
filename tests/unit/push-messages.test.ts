import { describe, expect, it } from "vitest";
import { assessmentsMessage, groupMessage, noticeDate, studyMessage } from "@/lib/push/messages";

const TODAY = "2026-12-01"; // a Tuesday

describe("Provas e entregas", () => {
  const p1 = { title: "P1", subjectId: "s1", subject: "Bioquímica", date: "2026-12-04", topicsLeft: 5 };
  const seminar = { title: "Seminário", subjectId: "s2", subject: "Imunologia", date: "2026-12-02", topicsLeft: 0 };

  it("writes the day the app's way", () => {
    expect(noticeDate("2026-12-04")).toBe("Sexta, 4 dez.");
    expect(noticeDate("2027-03-01")).toBe("Segunda, 1 mar.");
  });

  it("3 days before, with the topics still to review", () => {
    expect(assessmentsMessage(TODAY, [p1])).toEqual({
      kind: "provas",
      title: "P1 de Bioquímica em 3 dias",
      body: "Sexta, 4 dez. Faltam 5 tópicos para revisar.",
      url: "/materias/s1",
    });
  });

  it("the day before comes first, and the others are counted", () => {
    const message = assessmentsMessage(TODAY, [p1, seminar]);
    expect(message?.title).toBe("Amanhã: Seminário de Imunologia");
    expect(message?.body).toBe("Quarta, 2 dez. E mais 1 avaliação chegando.");
  });

  it("nothing on other days, and an assessment without subject keeps its title", () => {
    expect(assessmentsMessage(TODAY, [{ ...p1, date: "2026-12-03" }])).toBeNull();
    expect(assessmentsMessage(TODAY, [{ ...p1, date: "2026-12-01" }])).toBeNull();
    expect(assessmentsMessage(TODAY, [{ ...p1, subject: null, subjectId: null, topicsLeft: 1 }])).toMatchObject({
      title: "P1 em 3 dias",
      body: "Sexta, 4 dez. Falta 1 tópico para revisar.",
      url: "/inicio",
    });
  });
});

describe("Lembrete de estudo", () => {
  it("counts the topics to review and names the weakest", () => {
    const review = [
      { topic: "Membros superiores", subject: "Anatomia Humana" },
      { topic: "Crânio", subject: "Anatomia Humana" },
      { topic: "Ciclo de Krebs", subject: "Bioquímica" },
    ];
    expect(studyMessage(review)).toEqual({
      kind: "estudo",
      title: "3 tópicos para revisar",
      body: "Anatomia Humana: Membros superiores e mais 2.",
      url: "/estudo",
    });
    expect(studyMessage([{ topic: "Crânio", subject: null }])).toMatchObject({
      title: "1 tópico para revisar",
      body: "Crânio.",
    });
  });

  it("nothing to say, nothing sent", () => {
    expect(studyMessage([])).toBeNull();
  });
});

describe("Atividade do grupo", () => {
  it("names who passed her and what it takes to get the place back", () => {
    expect(groupMessage({ passer: "Júlia", missing: 40, backTo: 2 })).toEqual({
      kind: "grupo",
      title: "Júlia passou você no ranking da semana",
      body: "Faltam 40 pts para voltar ao 2º lugar.",
      url: "/grupo",
    });
    expect(groupMessage({ passer: "", missing: 1, backTo: 1 }).body).toBe("Falta 1 pt para voltar ao 1º lugar.");
  });
});
