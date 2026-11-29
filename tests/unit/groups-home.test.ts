import { describe, expect, it } from "vitest";
import { miniRanking } from "@/features/groups/home-ranking";
import { avatarColor, type LeaderboardRow } from "@/lib/groups/model";

const row = (name: string, points: number, extra: Partial<LeaderboardRow> = {}): LeaderboardRow => ({
  user_id: name,
  name,
  avatar_path: null,
  is_me: false,
  hidden: false,
  points,
  focus_minutes: 0,
  goals: 0,
  tests: 0,
  streak: 0,
  ...extra,
});

describe("mini ranking do Início", () => {
  it("os 3 primeiros, e você quando está mais abaixo", () => {
    const rows = [row("Ana", 50), row("Bia", 40), row("Caio", 30), row("Duda", 20), row("Maria", 10, { is_me: true })];
    expect(miniRanking(rows).map((l) => [l.position, l.row.name])).toEqual([
      [1, "Ana"],
      [2, "Bia"],
      [3, "Caio"],
      [5, "Maria"],
    ]);
  });

  it("você no pódio não se repete; oculto, não aparece", () => {
    expect(miniRanking([row("Maria", 50, { is_me: true }), row("Ana", 40)]).map((l) => l.row.name)).toEqual([
      "Maria",
      "Ana",
    ]);
    expect(
      miniRanking([row("Ana", 40), row("Maria", 50, { is_me: true, hidden: true })]).map((l) => l.row.name),
    ).toEqual(["Ana"]);
  });

  it("cada pessoa tem sempre a mesma cor", () => {
    expect(avatarColor("abc")).toBe(avatarColor("abc"));
  });
});
