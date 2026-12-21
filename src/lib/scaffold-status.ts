import { humanizeCode } from "@/lib/human-readable";
import { scaffoldStatusTone, SEMANTIC_TONE_HEX } from "@/lib/semantic-tones";

export const SCAFFOLD_STATUS_FILTER_OPTIONS = [
  "liberado",
  "pendente_liberacao",
  "em_montagem",
  "reprovado",
  "interditado",
  "vencido",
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

/**
 * Status a mostrar para uma inspeção: uma liberação aprovada cuja validade
 * já passou aparece como "vencido" em vez de "aprovado".
 */
export function getEffectiveInspectionStatus(
  result: string,
  inspectionDate: Date | string,
  validityDays: number,
  now: Date = new Date(),
) {
  if (result === "reprovado" || !(validityDays > 0)) return result;
  const date =
    inspectionDate instanceof Date ? inspectionDate : new Date(inspectionDate);
  if (Number.isNaN(date.getTime())) return result;
  const expiresAt = date.getTime() + validityDays * 86_400_000;
  return expiresAt < now.getTime() ? "vencido" : result;
}

/**
 * Motivo pelo qual o andaime não pode receber inspeção, ou null se pode.
 *
 * Andaime em montagem precisa de "Concluir montagem" (feito pela execução)
 * antes da inspeção; andaime desmontado não volta a ser inspecionado.
 * A regra vale no servidor, para o site e para o app.
 */
export function getInspectionBlockReason(status: string | null | undefined) {
  if (status === "em_montagem") {
    return "Andaime em montagem. A execução precisa concluir a montagem antes da inspeção.";
  }
  if (status === "desmontado") {
    return "Andaime desmontado não pode ser inspecionado.";
  }
  return null;
}

/**
 * Motivo pelo qual o andaime não pode ser desmontado, ou null se pode.
 * Igual à ficha do site: interditado ou reprovado precisa ser tratado antes,
 * e o que já foi desmontado não é desmontado de novo.
 */
export function getDismantleBlockReason(status: string | null | undefined) {
  if (status === "interditado" || status === "reprovado") {
    return "Andaime interditado ou reprovado não pode ser desmontado. Resolva a interdição ou a reprovação antes.";
  }
  if (status === "desmontado") return "Este andaime já foi desmontado.";
  return null;
}
