import { describe, expect, it } from "vitest";
import {
  boardColumns,
  dueLabel,
  eventFormSchema,
  eventTimeLabel,
  formatMinutes,
  hoursFormSchema,
  hoursProgress,
  localParts,
  nextEvent,
  pickProject,
  projectFormSchema,
  weekdayShort,
  zonedIso,
} from "@/lib/extension/model";
import { projectHours } from "@/features/extension/hours-sheet";

describe("projeto de extensão: horários em São Paulo", () => {
  it("16h em São Paulo é 19h UTC, e volta igual", () => {
    expect(zonedIso("2026-11-30", "16:00")).toBe("2026-11-30T19:00:00.000Z");
    expect(localParts("2026-11-30T19:00:00.000Z")).toEqual({ day: "2026-11-30", time: "16:00" });
    // Late at night there is already the next day in UTC.
    expect(zonedIso("2026-11-30", "22:30")).toBe("2026-12-01T01:30:00.000Z");
    expect(localParts("2026-12-01T01:30:00.000Z")).toEqual({ day: "2026-11-30", time: "22:30" });
  });

  it("o horário como na lista, e o dia da semana", () => {
    expect(eventTimeLabel(zonedIso("2026-11-28", "08:00"), zonedIso("2026-11-28", "12:00"))).toBe("8h às 12h");
    expect(eventTimeLabel(zonedIso("2026-11-30", "16:30"), null)).toBe("16h30");
    expect(weekdayShort("2026-11-28")).toBe("sáb");
    expect(weekdayShort("2026-11-30")).toBe("seg");
  });
});

describe("projeto de extensão: horas na fila", () => {
  it("somam com as do servidor, sem contar duas vezes a que já subiu", () => {
    const server = [
      { id: "a", project_id: "p", task_id: null, worked_on: "2026-11-21", minutes: 180, activity: "UBS" },
      { id: "b", project_id: "outro", task_id: null, worked_on: "2026-11-22", minutes: 60, activity: "X" },
    ] as never[];
    const hours = (id: string, worked_on: string) => ({
      id,
      kind: "hours" as const,
      createdAt: 1,
      hours: { id, project_id: "p", task_id: null, worked_on, minutes: 210, activity: "Feira" },
    });
    const entries = projectHours(server, [hours("a", "2026-11-21"), hours("c", "2026-11-28")], "p");
    expect(entries.map((e) => [e.id, e.queued])).toEqual([
      ["c", true],
      ["a", false],
    ]);
  });
});

describe("projeto de extensão: qual projeto abre", () => {
  const p = (id: string, created_at: string, archived_at: string | null = null) => ({ id, created_at, archived_at });
  const projects = [
    p("velho", "2026-03-01T00:00:00Z"),
    p("novo", "2026-08-01T00:00:00Z"),
    p("arq", "2026-10-01T00:00:00Z", "2026-11-01T00:00:00Z"),
  ];

  it("o escolhido neste aparelho, mesmo arquivado", () => {
    expect(pickProject(projects, "velho")?.id).toBe("velho");
    expect(pickProject(projects, "arq")?.id).toBe("arq");
  });

  it("sem escolha (ou excluído), o mais novo em uso; nenhum, nada", () => {
    expect(pickProject(projects, null)?.id).toBe("novo");
    expect(pickProject(projects, "sumiu")?.id).toBe("novo");
    expect(pickProject([], null)).toBeNull();
  });
});

describe("projeto de extensão: data do card", () => {
  it("hoje, amanhã, ontem, ou o dia; atrasada só se não está feita", () => {
    expect(dueLabel("2026-11-28", "2026-11-28", false)).toEqual({ text: "Hoje", late: false });
    expect(dueLabel("2026-11-29", "2026-11-28", false)).toEqual({ text: "Amanhã", late: false });
    expect(dueLabel("2026-11-27", "2026-11-28", false)).toEqual({ text: "Ontem", late: true });
    expect(dueLabel("2026-11-27", "2026-11-28", true)).toEqual({ text: "Ontem", late: false });
    expect(dueLabel("2026-12-02", "2026-11-28", false)).toEqual({ text: "2 dez", late: false });
  });
});

describe("projeto de extensão: horas", () => {
  it("escreve a duração como na tela", () => {
    expect(formatMinutes(210)).toBe("3h30");
    expect(formatMinutes(60)).toBe("1h");
    expect(formatMinutes(65)).toBe("1h05");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(0)).toBe("0 min");
  });

  it("“32h de 60h”: horas inteiras feitas e a barra", () => {
    expect(hoursProgress(32 * 60 + 50, 60)).toEqual({ done: 32, required: 60, percent: 55, complete: false });
    expect(hoursProgress(61 * 60, 60)).toMatchObject({ done: 61, percent: 100, complete: true });
  });

  it("um registro tem de 1 minuto a 24 horas e diz o que foi feito", () => {
    const base = { worked_on: "2026-11-28", activity: "Feira de saúde", task_id: null };
    expect(hoursFormSchema.safeParse({ ...base, hours: 3, minutes: 30 }).success).toBe(true);
    expect(hoursFormSchema.safeParse({ ...base, hours: 0, minutes: 0 }).success).toBe(false);
    expect(hoursFormSchema.safeParse({ ...base, hours: 24, minutes: 1 }).success).toBe(false);
    expect(hoursFormSchema.safeParse({ ...base, activity: "  ", hours: 1, minutes: 0 }).success).toBe(false);
  });
});

describe("projeto de extensão: quadro e cronograma", () => {
  it("separa os cards por coluna, na ordem", () => {
    const card = (id: string, status: string, position: number) => ({
      id,
      status,
      position,
      created_at: "2026-11-01T00:00:00Z",
    });
    const columns = boardColumns([
      card("c", "fazendo", 2),
      card("a", "a_fazer", 2),
      card("b", "a_fazer", 0.5),
      card("d", "feito", 1),
    ]);
    expect(columns.a_fazer.map((t) => t.id)).toEqual(["b", "a"]);
    expect(columns.fazendo.map((t) => t.id)).toEqual(["c"]);
    expect(columns.feito.map((t) => t.id)).toEqual(["d"]);
  });

  it("o próximo encontro é o primeiro que ainda não terminou", () => {
    const now = new Date("2026-11-28T13:00:00Z");
    const events = [
      { id: "passado", starts_at: "2026-11-21T12:00:00Z", ends_at: null },
      { id: "depois", starts_at: "2026-11-30T19:00:00Z", ends_at: null },
      { id: "agora", starts_at: "2026-11-28T11:00:00Z", ends_at: "2026-11-28T15:00:00Z" },
    ];
    expect(nextEvent(events, now)?.id).toBe("agora");
    expect(nextEvent(events, new Date("2026-12-01T00:00:00Z"))).toBeNull();
  });

  it("um encontro não termina antes de começar", () => {
    const base = { title: "Feira", kind: "acao", place: "", notes: "", starts_at: "2026-11-28T11:00:00-03:00" };
    expect(eventFormSchema.safeParse({ ...base, ends_at: "2026-11-28T15:00:00-03:00" }).success).toBe(true);
    expect(eventFormSchema.safeParse({ ...base, ends_at: "2026-11-28T10:00:00-03:00" }).success).toBe(false);
  });

  it("um projeto tem nome e exige horas inteiras", () => {
    const base = { name: "Hipertensão na comunidade", advisor: "", due_date: "", required_hours: 60 };
    expect(projectFormSchema.safeParse(base).success).toBe(true);
    expect(projectFormSchema.safeParse({ ...base, name: " " }).success).toBe(false);
    expect(projectFormSchema.safeParse({ ...base, required_hours: 0 }).success).toBe(false);
    expect(projectFormSchema.safeParse({ ...base, due_date: "31/12" }).success).toBe(false);
  });
});
