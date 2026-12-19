export type FilterOption = { value: string; label: string };

/** Lista vazia = nenhum filtro (mostra tudo). */
export function matchesSelection(selected: readonly string[], value: string) {
  return selected.length === 0 || selected.includes(value);
}

export function toggleSelection(selected: readonly string[], value: string) {
  return selected.includes(value)
    ? selected.filter((item) => item !== value)
    : [...selected, value];
}

export function summarizeSelection(
  selected: readonly string[],
  options: readonly FilterOption[],
  emptyLabel: string,
) {
  if (selected.length === 0) return emptyLabel;
  if (selected.length === 1) {
    return options.find((option) => option.value === selected[0])?.label ?? emptyLabel;
  }
  return `${selected.length} selecionados`;
}
