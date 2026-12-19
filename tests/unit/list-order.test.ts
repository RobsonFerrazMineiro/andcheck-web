import { describe, expect, it } from "vitest";

import {
  isSortOrder,
  latestInspectionPerScaffold,
  latestPerGroup,
  sortByDate,
} from "@/lib/list-order";

const inspections = [
  { id: "a", scaffold_id: "s1", date: "2026-08-10T10:00:00.000Z" },
  { id: "b", scaffold_id: "s2", date: "2026-08-12T10:00:00.000Z" },
  { id: "c", scaffold_id: "s1", date: "2026-08-19T10:00:00.000Z" },
  { id: "d", scaffold_id: "s3", date: "2026-12-08T10:00:00.000Z" },
  { id: "e", scaffold_id: "s3", date: "2026-08-08T10:00:00.000Z" },
];

describe("sortByDate", () => {
  it("ordena do mais recente para o mais antigo", () => {
    expect(
      sortByDate(inspections, (row) => row.date, "recent").map((row) => row.id),
    ).toEqual(["d", "c", "b", "a", "e"]);
  });

  it("ordena do mais antigo para o mais recente", () => {
    expect(
      sortByDate(inspections, (row) => row.date, "oldest").map((row) => row.id),
    ).toEqual(["e", "a", "b", "c", "d"]);
  });

  it("não altera o array original", () => {
    const copy = [...inspections];
    sortByDate(inspections, (row) => row.date, "oldest");
    expect(inspections).toEqual(copy);
  });

  it("mantém registros sem data no fim e preserva a ordem em empates", () => {
    const rows = [
      { id: "x", date: null },
      { id: "y", date: new Date("2026-01-01T00:00:00Z") },
      { id: "z", date: "2026-01-01T00:00:00Z" },
      { id: "w", date: "data inválida" },
    ];
    expect(sortByDate(rows, (row) => row.date, "recent").map((r) => r.id)).toEqual([
      "y",
      "z",
      "x",
      "w",
    ]);
    expect(sortByDate(rows, (row) => row.date, "oldest").map((r) => r.id)).toEqual([
      "y",
      "z",
      "x",
      "w",
    ]);
  });
});

describe("latestInspectionPerScaffold", () => {
  it("mantém só a inspeção mais recente de cada andaime, na ordem original", () => {
    expect(latestInspectionPerScaffold(inspections).map((row) => row.id)).toEqual([
      "b",
      "c",
      "d",
    ]);
  });

  it("em empate de data fica o primeiro registro", () => {
    const rows = [
      { id: "1", scaffold_id: "s", date: "2026-08-08T10:00:00.000Z" },
      { id: "2", scaffold_id: "s", date: "2026-08-08T10:00:00.000Z" },
    ];
    expect(latestInspectionPerScaffold(rows).map((row) => row.id)).toEqual(["1"]);
  });

  it("prefere um registro com data a um sem data", () => {
    const rows = [
      { id: "1", key: "k", date: null },
      { id: "2", key: "k", date: "2026-01-01" },
    ];
    expect(
      latestPerGroup(rows, (row) => row.key, (row) => row.date).map((r) => r.id),
    ).toEqual(["2"]);
  });
});

describe("validadores", () => {
  it("aceita só valores conhecidos", () => {
    expect(isSortOrder("recent")).toBe(true);
    expect(isSortOrder("oldest")).toBe(true);
    expect(isSortOrder("asc")).toBe(false);
  });
});
