import { describe, expect, it } from "vitest";
import { deleteRefusal, isDeleteWord, maskEmail } from "@/lib/account/delete";

describe("Excluir conta", () => {
  it("takes the word in any case, with spaces around", () => {
    expect(isDeleteWord("EXCLUIR")).toBe(true);
    expect(isDeleteWord(" excluir ")).toBe(true);
    expect(isDeleteWord("Excluir")).toBe(true);
    expect(isDeleteWord("EXCLUI")).toBe(false);
    expect(isDeleteWord("EXCLUIR CONTA")).toBe(false);
    expect(isDeleteWord("")).toBe(false);
  });

  it("hides most of the e-mail", () => {
    expect(maskEmail("maria.souza@gmail.com")).toBe("ma•••@gmail.com");
    expect(maskEmail("ab@x.com")).toBe("a•••@x.com");
    expect(maskEmail("a@x.com")).toBe("a•••@x.com");
    expect(maskEmail("sem-arroba")).toBe("seu e-mail");
  });

  it("explains the server's refusals", () => {
    expect(deleteRefusal("LQ030")).toMatch(/código expirou/);
    expect(deleteRefusal("LQ031")).toMatch(/arquivos/);
    expect(deleteRefusal("42501")).toBeNull();
    expect(deleteRefusal(undefined)).toBeNull();
  });
});
