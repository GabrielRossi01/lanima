// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearPendingInvite, readPendingInvite, savePendingInvite } from "@/features/groups/pending-invite";
import { ownHours } from "@/features/extension/hours-sheet";
import {
  assigneesByTask,
  coordinates,
  nextCoordinator,
  projectInviteHref,
  teamErrorMessage,
  teamLabel,
  teamMembers,
} from "@/lib/extension/model";

const person = (name: string, extra: { is_member?: boolean; is_coordinator?: boolean } = {}) => ({
  name,
  is_member: extra.is_member ?? true,
  is_coordinator: extra.is_coordinator ?? false,
});

describe("equipe do projeto", () => {
  it("“Equipe de N” só quando há mais de uma pessoa", () => {
    expect(teamLabel(1)).toBeNull();
    expect(teamLabel(4)).toBe("Equipe de 4");
  });

  it("quem coordena é quem tem o projeto", () => {
    expect(coordinates({ user_id: "a" }, "a")).toBe(true);
    expect(coordinates({ user_id: "a" }, "b")).toBe(false);
    expect(coordinates({ user_id: null }, undefined)).toBe(false);
  });

  it("se a coordenação sai, assume o membro mais antigo (não quem já saiu)", () => {
    const people = [
      person("Ana", { is_coordinator: true }),
      person("Bia", { is_member: false }),
      person("Caio"),
      person("Duda"),
    ];
    expect(teamMembers(people).map((p) => p.name)).toEqual(["Ana", "Caio", "Duda"]);
    expect(nextCoordinator(people)?.name).toBe("Caio");
    expect(nextCoordinator([person("Ana", { is_coordinator: true })])).toBeNull();
  });

  it("os erros da equipe ditos com clareza", () => {
    expect(teamErrorMessage("LQ024")).toBe("Esta equipe já tem 10 pessoas, o máximo.");
    expect(teamErrorMessage("LQ025")).toMatch(/Só quem está na equipe/);
    expect(teamErrorMessage("PGRST116")).toBeNull();
  });

  it("o link do convite", () => {
    expect(projectInviteHref("HIP-7Q3")).toBe("/entrar/projeto/HIP-7Q3");
  });

  it("os responsáveis de cada cartão são pessoas da equipe; quem saiu não aparece", () => {
    const people = [
      { user_id: "ana", is_member: true },
      { user_id: "bia", is_member: false },
      { user_id: "caio", is_member: true },
    ];
    const rows = [
      { task_id: "t1", user_id: "ana", project_id: "p" },
      { task_id: "t1", user_id: "caio", project_id: "p" },
      { task_id: "t2", user_id: "bia", project_id: "p" },
    ];
    const map = assigneesByTask(rows, people);
    expect(map.get("t1")?.map((p) => p.user_id)).toEqual(["ana", "caio"]);
    expect(map.has("t2")).toBe(false);
  });

  it("suas horas: as que você registrou e as que esperam na fila deste aparelho", () => {
    const entries = [
      { id: "1", user_id: "ana", queued: false },
      { id: "2", user_id: "maria", queued: false },
      { id: "3", user_id: null, queued: true },
    ];
    expect(ownHours(entries, "maria").map((e) => e.id)).toEqual(["2", "3"]);
    expect(ownHours(entries, undefined).map((e) => e.id)).toEqual(["3"]);
  });
});

describe("convite guardado no aparelho", () => {
  beforeEach(() => clearPendingInvite());

  it("lembra se é de grupo ou de projeto", () => {
    savePendingInvite("hip 7q3", "projeto");
    expect(readPendingInvite()).toEqual({ kind: "projeto", code: "HIP-7Q3" });
    savePendingInvite("BIO-4K2");
    expect(readPendingInvite()).toEqual({ kind: "grupo", code: "BIO-4K2" });
  });

  it("um código guardado antes (sem o tipo) é de grupo; lixo é ignorado", () => {
    localStorage.setItem("lanima:convite", "BIO-4K2");
    expect(readPendingInvite()).toEqual({ kind: "grupo", code: "BIO-4K2" });
    localStorage.setItem("lanima:convite", "festa:BIO-4K2");
    expect(readPendingInvite()).toBeNull();
    localStorage.setItem("lanima:convite", "projeto:xx");
    expect(readPendingInvite()).toBeNull();
  });
});
