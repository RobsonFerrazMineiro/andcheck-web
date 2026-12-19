import { describe, expect, it } from "vitest";

import { parseScaffoldScope } from "@/components/shared/scaffold-scope-notice";

describe("parseScaffoldScope", () => {
  it("lê o andaime vindo do botão Ver todas", () => {
    expect(
      parseScaffoldScope({ scaffold_id: "abc", scaffold_code: "AND-2026-0106" }),
    ).toEqual({ id: "abc", code: "AND-2026-0106" });
  });

  it("usa o id quando não vem o código", () => {
    expect(parseScaffoldScope({ scaffold_id: "abc" })).toEqual({
      id: "abc",
      code: "abc",
    });
  });

  it("ignora quando não há andaime ou o valor é inválido", () => {
    expect(parseScaffoldScope({})).toBeNull();
    expect(parseScaffoldScope({ scaffold_id: "x".repeat(65) })).toBeNull();
  });
});
