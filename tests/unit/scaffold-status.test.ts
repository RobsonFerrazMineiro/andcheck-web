import { describe, expect, it } from "vitest";
import {
  getEffectiveInspectionStatus,
  getEffectiveScaffoldStatus,
  getDismantleBlockReason,
  getInspectionBlockReason,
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

describe("getEffectiveInspectionStatus", () => {
  it("mostra vencido quando a liberação aprovada passou da validade", () => {
    expect(
      getEffectiveInspectionStatus("aprovado", "2026-12-08T09:53:00.000Z", 7, now),
    ).toBe("vencido");
  });

  it("mantém aprovado dentro da validade", () => {
    expect(
      getEffectiveInspectionStatus("aprovado", "2026-12-17T09:00:00.000Z", 7, now),
    ).toBe("aprovado");
  });

  it("não muda inspeções reprovadas nem sem validade", () => {
    expect(
      getEffectiveInspectionStatus("reprovado", "2026-01-01T00:00:00.000Z", 7, now),
    ).toBe("reprovado");
    expect(
      getEffectiveInspectionStatus("aprovado", "2026-01-01T00:00:00.000Z", 0, now),
    ).toBe("aprovado");
  });
});

describe("getInspectionBlockReason", () => {
  it("bloqueia inspeção de andaime em montagem ou desmontado", () => {
    expect(getInspectionBlockReason("em_montagem")).toMatch(/concluir a montagem/);
    expect(getInspectionBlockReason("desmontado")).toMatch(/desmontado/);
  });

  it("permite inspeção nas demais situações", () => {
    for (const status of ["pendente_liberacao", "liberado", "reprovado", "interditado", "vencido"]) {
      expect(getInspectionBlockReason(status)).toBeNull();
    }
  });
});

describe("getDismantleBlockReason", () => {
  it("segue a ficha do site", () => {
    expect(getDismantleBlockReason("interditado")).not.toBeNull();
    expect(getDismantleBlockReason("reprovado")).not.toBeNull();
    expect(getDismantleBlockReason("desmontado")).not.toBeNull();
    for (const status of ["em_montagem", "pendente_liberacao", "liberado", "vencido"]) {
      expect(getDismantleBlockReason(status)).toBeNull();
    }
  });
});
