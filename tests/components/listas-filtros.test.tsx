import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  AndaimesClient,
  type ScaffoldRow,
} from "@/app/(dashboard)/andaimes/andaimes-client";
import {
  NaoConformidadesClient,
  type NonConformityRow,
} from "@/app/(dashboard)/nao-conformidades/nao-conformidades-client";

function scaffold(id: string, status: string, area: string): ScaffoldRow {
  return {
    id,
    code: `AND-${id}`,
    type: "tubular",
    status,
    location: "Local",
    area,
    height: 2,
    responsible: "Ana",
    validity_date: null,
    last_activity_at: "2026-12-01T00:00:00.000Z",
    _count: { inspections: 1 },
  };
}

function hrefs(prefix: string) {
  return screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href): href is string => Boolean(href?.startsWith(prefix)))
    .sort();
}

function pick(group: string, ...options: string[]) {
  fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${group}:`) })[0]);
  const menu = screen.getByRole("group", { name: group });
  for (const option of options) {
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: option }));
  }
}

describe("Andaimes – filtros de múltipla escolha", () => {
  const data = [
    scaffold("1", "liberado", "Clarificação"),
    scaffold("2", "vencido", "Clarificação"),
    scaffold("3", "em_montagem", "Calcinação"),
    scaffold("4", "pendente_liberacao", "Calcinação"),
  ];

  it("combina vários status e remove pelo chip", () => {
    render(<AndaimesClient initialData={data} canCreateScaffold={false} />);
    pick("Status", "Vencido", "Pendente de liberação");
    expect(hrefs("/andaimes/")).toEqual(["/andaimes/2", "/andaimes/4"]);

    fireEvent.click(screen.getByRole("button", { name: "Remover filtro Vencido" }));
    expect(hrefs("/andaimes/")).toEqual(["/andaimes/4"]);

    fireEvent.click(screen.getByRole("button", { name: "Limpar tudo" }));
    expect(hrefs("/andaimes/")).toHaveLength(4);
  });

  it("filtra por área", () => {
    render(<AndaimesClient initialData={data} canCreateScaffold={false} />);
    pick("Área", "Calcinação");
    expect(hrefs("/andaimes/")).toEqual(["/andaimes/3", "/andaimes/4"]);
  });
});

function nc(id: string, status: string, classification: string): NonConformityRow {
  return {
    id,
    code: `NC-${id}`,
    title: "Falha",
    description: null,
    classification,
    status,
    companyId: "Superus",
    dueDate: null,
    closedAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    scaffold: { id: "s1", code: "AND-1", area: "A", location: "L", company: "Superus" },
    originInspection: {
      id: "i1",
      date: "2026-12-01T00:00:00.000Z",
      result: "reprovado",
      inspector_name: "Ana",
    },
    responsibleUser: null,
    _count: { evidences: 0, comments: 0 },
  } as unknown as NonConformityRow;
}

describe("Não Conformidades – filtros de múltipla escolha", () => {
  it("combina vários status", () => {
    render(
      <NaoConformidadesClient
        initialData={[
          nc("1", "OPEN", "CRITICAL"),
          nc("2", "IN_PROGRESS", "MINOR"),
          nc("3", "CLOSED", "MINOR"),
        ]}
      />,
    );
    const statusGroup = "Status";
    fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${statusGroup}:`) })[0]);
    const menu = screen.getByRole("group", { name: statusGroup });
    const options = within(menu).getAllByRole("menuitemcheckbox");
    fireEvent.click(options[0]);
    fireEvent.click(options[options.length - 1]);
    expect(hrefs("/nao-conformidades/").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Limpar tudo" })).toBeInTheDocument();
  });
});
