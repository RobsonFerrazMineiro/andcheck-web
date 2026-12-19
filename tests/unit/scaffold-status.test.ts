import { describe, expect, it } from "vitest";
import {
  getEffectiveScaffoldStatus,
  withEffectiveScaffoldStatus,
} from "@/lib/scaffold-status";

const now = new Date("2026-12-19T12:00:00.000Z");

describe("getEffectiveScaffoldStatus", () => {
  it("mostra vencido quando um andaime liberado passou da validade", () => {
    expect(
      getEffectiveScaffoldStatus("liberado", new Date("2026-12-19T11:59:00.000Z"), now),
    ).toBe("vencido");
  });

  it("mantém liberado enquanto a validade não passou", () => {
    expect(
      getEffectiveScaffoldStatus("liberado", new Date("2026-12-19T12:01:00.000Z"), now),
    ).toBe("liberado");
  });

  it("aceita a data como texto, como vem do cache", () => {
    expect(
      getEffectiveScaffoldStatus("liberado", "2026-12-18T00:00:00.000Z", now),
    ).toBe("vencido");
  });

  it("não muda outros status nem andaimes sem validade", () => {
    expect(
      getEffectiveScaffoldStatus("interditado", new Date("2026-01-01"), now),
    ).toBe("interditado");
    expect(getEffectiveScaffoldStatus("liberado", null, now)).toBe("liberado");
    expect(getEffectiveScaffoldStatus("liberado", "data inválida", now)).toBe(
      "liberado",
    );
  });
});

describe("withEffectiveScaffoldStatus", () => {
  it("devolve uma cópia com o status efetivo sem alterar o original", () => {
    const scaffold = {
      id: "s1",
      status: "liberado",
      validity_date: new Date("2026-12-01T00:00:00.000Z"),
    };
    const result = withEffectiveScaffoldStatus(scaffold, now);
    expect(result.status).toBe("vencido");
    expect(result.id).toBe("s1");
    expect(scaffold.status).toBe("liberado");
  });

  it("devolve o mesmo objeto quando nada muda", () => {
    const scaffold = { status: "em_montagem", validity_date: null };
    expect(withEffectiveScaffoldStatus(scaffold, now)).toBe(scaffold);
  });
});
