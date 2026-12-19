"use client";

import { useState } from "react";

export const LIST_PAGE_SIZE = 30;

/**
 * Mostra a lista aos poucos ("Mostrar mais"). Quando `resetKey` muda
 * (filtros, busca ou ordem), volta para a primeira página.
 */
export function usePagedList<T>(
  items: readonly T[],
  resetKey: string,
  pageSize: number = LIST_PAGE_SIZE,
) {
  const [state, setState] = useState({ key: resetKey, count: pageSize });
  const count = state.key === resetKey ? state.count : pageSize;
  if (state.key !== resetKey) {
    setState({ key: resetKey, count: pageSize });
  }

  return {
    visible: items.slice(0, count),
    shown: Math.min(count, items.length),
    total: items.length,
    hasMore: count < items.length,
    showMore: () =>
      setState({ key: resetKey, count: count + pageSize }),
  };
}
