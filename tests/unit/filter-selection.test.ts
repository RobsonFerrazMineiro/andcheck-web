import { describe, expect, it } from "vitest";

import {
  matchesSelection,
  summarizeSelection,
  toggleSelection,
} from "@/lib/filter-selection";

const options = [
  { value: "aprovado", label: "Aprovado" },
  { value: "reprovado", label: "Reprovado" },
];

describe("filtros de múltipla escolha", () => {
  it("sem nada marcado, aceita tudo", () => {
    expect(matchesSelection([], "aprovado")).toBe(true);
  });

  it("aceita qualquer um dos valores marcados", () => {
    expect(matchesSelection(["aprovado", "reprovado"], "reprovado")).toBe(true);
    expect(matchesSelection(["aprovado"], "reprovado")).toBe(false);
  });

  it("marca e desmarca sem alterar a lista original", () => {
    const selected = ["aprovado"];
    expect(toggleSelection(selected, "reprovado")).toEqual(["aprovado", "reprovado"]);
    expect(toggleSelection(selected, "aprovado")).toEqual([]);
    expect(selected).toEqual(["aprovado"]);
  });

  it("resume a seleção para o botão", () => {
    expect(summarizeSelection([], options, "Todos")).toBe("Todos");
    expect(summarizeSelection(["reprovado"], options, "Todos")).toBe("Reprovado");
    expect(summarizeSelection(["aprovado", "reprovado"], options, "Todos")).toBe(
      "2 selecionados",
    );
  });
});
