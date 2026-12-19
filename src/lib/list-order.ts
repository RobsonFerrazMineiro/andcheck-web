export type SortOrder = "recent" | "oldest";

export const DEFAULT_SORT_ORDER: SortOrder = "recent";

export const SORT_ORDER_OPTIONS: Array<{ value: SortOrder; label: string }> = [
  { value: "recent", label: "Mais recentes primeiro" },
  { value: "oldest", label: "Mais antigos primeiro" },
];

export function isSortOrder(value: unknown): value is SortOrder {
  return value === "recent" || value === "oldest";
}

export function getSortOrderLabel(order: SortOrder) {
  return order === "oldest" ? "Mais antigos" : "Mais recentes";
}

type DateInput = Date | string | null | undefined;

export function toTime(value: DateInput): number | null {
  if (!value) return null;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Ordena por data sem alterar o array original.
 * Registros sem data ficam sempre no fim; empates mantêm a ordem recebida.
 */
export function sortByDate<T>(
  rows: readonly T[],
  getDate: (row: T) => DateInput,
  order: SortOrder,
): T[] {
  const direction = order === "oldest" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, time: toTime(getDate(row)) }))
    .sort((left, right) => {
      if (left.time === null && right.time === null) return left.index - right.index;
      if (left.time === null) return 1;
      if (right.time === null) return -1;
      if (left.time !== right.time) return (left.time - right.time) * direction;
      return left.index - right.index;
    })
    .map(({ row }) => row);
}

/**
 * Mantém só o registro mais recente de cada grupo (ex.: cada andaime).
 * Em empate de data, fica o que aparece primeiro na lista recebida.
 */
export function latestPerGroup<T>(
  rows: readonly T[],
  getKey: (row: T) => string,
  getDate: (row: T) => DateInput,
): T[] {
  const latest = new Map<string, { row: T; time: number | null }>();
  for (const row of rows) {
    const key = getKey(row);
    const time = toTime(getDate(row));
    const current = latest.get(key);
    if (
      !current ||
      (time !== null && (current.time === null || time > current.time))
    ) {
      latest.set(key, { row, time });
    }
  }
  const kept = new Set(Array.from(latest.values(), (entry) => entry.row));
  return rows.filter((row) => kept.has(row));
}

export function latestInspectionPerScaffold<
  T extends { scaffold_id: string; date: DateInput },
>(rows: readonly T[]): T[] {
  return latestPerGroup(
    rows,
    (row) => row.scaffold_id,
    (row) => row.date,
  );
}
