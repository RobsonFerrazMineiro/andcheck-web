import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  AndaimesClient,
  type ScaffoldRow,
} from "@/app/(dashboard)/andaimes/andaimes-client";

function scaffold(n: number): ScaffoldRow {
  const id = String(n).padStart(3, "0");
  return {
    id,
    code: `AND-${id}`,
    type: "tubular",
    status: n % 2 ? "liberado" : "em_montagem",
    location: "Local",
    area: "Área",
    height: 2,
    responsible: "Ana",
    validity_date: null,
    last_activity_at: `2026-12-${String((n % 28) + 1).padStart(2, "0")}T00:00:00.000Z`,
    _count: { inspections: 1 },
  };
}

const data = Array.from({ length: 70 }, (_, i) => scaffold(i + 1));

function cards() {
  return screen
    .getAllByRole("link")
    .filter((link) => /^\/andaimes\/\d+$/.test(link.getAttribute("href") ?? ""));
}

describe("paginação das listas", () => {
  it("mostra 30 por vez e carrega mais no botão", () => {
    render(<AndaimesClient initialData={data} canCreateScaffold={false} />);
    expect(cards()).toHaveLength(30);
    expect(screen.getByText("Mostrando 30 de 70")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
    expect(cards()).toHaveLength(60);

    fireEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
    expect(cards()).toHaveLength(70);
    expect(screen.queryByRole("button", { name: "Mostrar mais" })).toBeNull();
  });

  it("volta para a primeira página quando a busca muda", () => {
    render(<AndaimesClient initialData={data} canCreateScaffold={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar mais" }));
    expect(cards()).toHaveLength(60);

    fireEvent.change(screen.getByPlaceholderText(/Buscar por TAG/), {
      target: { value: "AND-0" },
    });
    expect(cards()).toHaveLength(30);
  });
});
