import { humanizeCode } from "@/lib/human-readable";
import { scaffoldStatusTone, SEMANTIC_TONE_HEX } from "@/lib/semantic-tones";

export const SCAFFOLD_STATUS_FILTER_OPTIONS = [
  "liberado",
  "pendente",
  "reprovado",
  "vencido",
  "em_montagem",
].map((value) => ({ value, label: humanizeCode(value) }));

export function getScaffoldStatusLabel(status: string) {
  return humanizeCode(status);
}

export function getScaffoldStatusColor(status: string) {
  return SEMANTIC_TONE_HEX[scaffoldStatusTone(status)];
}

/**
 * Status que deve ser mostrado ao usuário.
 *
 * Nenhum processo grava "vencido" no banco quando a validade passa: o andaime
 * continua "liberado". Por isso a validade é conferida na leitura, para que
 * listas, detalhes, filtros, QR e painéis mostrem "vencido" de forma igual.
 */
export function getEffectiveScaffoldStatus(
  status: string,
  validityDate: Date | string | null | undefined,
  now: Date = new Date(),
) {
  if (status !== "liberado" || !validityDate) return status;
  const validity =
    validityDate instanceof Date ? validityDate : new Date(validityDate);
  if (Number.isNaN(validity.getTime())) return status;
  return validity.getTime() < now.getTime() ? "vencido" : status;
}

export function withEffectiveScaffoldStatus<
  T extends { status: string; validity_date?: Date | string | null },
>(scaffold: T, now: Date = new Date()): T {
  const status = getEffectiveScaffoldStatus(
    scaffold.status,
    scaffold.validity_date,
    now,
  );
  return status === scaffold.status ? scaffold : { ...scaffold, status };
}
