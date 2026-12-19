import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InspecoesClient, type InspectionRow } from "@/app/(dashboard)/inspecoes/inspecoes-client";

function row(id: string, scaffold: string, date: string, result: string, inspector = "Ana"): InspectionRow {
  return {
    id,
    scaffold_id: scaffold,
    scaffold_code: `AND-${scaffold}`,
    scaffold_location: null,
    date,
    inspector_name: inspector,
    result,
    validity_days: 0,
    notes: null,
  };
}

const data = [
  row("i1", "0001", "2026-08-10T10:00:00.000Z", "reprovado"),
  row("i2", "0001", "2026-08-19T10:00:00.000Z", "aprovado"),
  row("i3", "0002", "2026-08-12T10:00:00.000Z", "reprovado", "Bruno"),
  row("i4", "0003", "2026-08-15T10:00:00.000Z", "aprovado_com_ressalvas"),
];

function codes() {
  return screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.startsWith("/inspecoes/i"));
}

describe("Inspeções – filtros", () => {
  it("mostra só a última liberação de cada andaime", () => {
    render(<InspecoesClient initialData={data} canCreateInspection={false} />);
    expect(codes()).toEqual(["/inspecoes/i2", "/inspecoes/i4", "/inspecoes/i3"]);
  });

  it("permite marcar vários resultados e remover pelo chip", () => {
    render(<InspecoesClient initialData={data} canCreateInspection={false} />);
    fireEvent.click(screen.getAllByRole("button", { name: /^Resultado:/ })[0]);
    const group = screen.getByRole("group", { name: "Resultado" });
    fireEvent.click(within(group).getByRole("menuitemcheckbox", { name: "Reprovado" }));
    fireEvent.click(
      within(group).getByRole("menuitemcheckbox", { name: "Aprovado com ressalvas" }),
    );
    expect(codes()).toEqual(["/inspecoes/i4", "/inspecoes/i3"]);

    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Reprovado" }));
    expect(codes()).toEqual(["/inspecoes/i4"]);

    fireEvent.click(screen.getByRole("button", { name: "Limpar tudo" }));
    expect(codes()).toHaveLength(3);
  });

  it("aberto pelo \"Ver todas\" de um andaime, mostra todo o histórico dele", () => {
    render(
      <InspecoesClient
        initialData={data}
        canCreateInspection={false}
        scaffoldScope={{ id: "0001", code: "AND-0001" }}
      />,
    );
    expect(codes()).toEqual(["/inspecoes/i2", "/inspecoes/i1"]);
    expect(
      screen.getByRole("link", { name: "Ver todos os andaimes" }),
    ).toHaveAttribute("href", "/inspecoes");
  });
});
