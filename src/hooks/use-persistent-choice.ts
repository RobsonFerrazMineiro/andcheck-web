"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_PREFIX = "andcheck:preferencia:";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readStorage(key: string) {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

/**
 * Guarda uma escolha de filtro (ex.: ordem da lista) no navegador.
 * No servidor e antes de hidratar usa sempre o valor padrão.
 */
export function usePersistentChoice<T extends string>(
  key: string,
  defaultValue: T,
  isValid: (value: unknown) => value is T,
): [T, (value: T) => void] {
  const stored = useSyncExternalStore(
    subscribe,
    () => readStorage(key),
    () => null,
  );
  const value = isValid(stored) ? stored : defaultValue;

  const setValue = useCallback(
    (next: T) => {
      try {
        window.localStorage.setItem(STORAGE_PREFIX + key, next);
      } catch {
        // Armazenamento indisponível (modo privado): a escolha vale só nesta tela.
      }
      listeners.forEach((listener) => listener());
    },
    [key],
  );

  return [value, setValue];
}
