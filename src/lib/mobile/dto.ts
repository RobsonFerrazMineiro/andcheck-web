import { humanizeCode } from "@/lib/human-readable";
import { getInspectionResultLabel } from "@/lib/inspection-results";
import { getScaffoldTypeLabel } from "@/lib/scaffold-types";
import { isActiveNonConformityStatus } from "@/lib/non-conformity-status";
import { getEffectiveInspectionStatus } from "@/lib/scaffold-status";

/** Formatos enxutos que o app recebe (datas em ISO). */

type DateLike = Date | string | null | undefined;

function iso(value: DateLike) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export type MobileScaffoldSummary = {
  id: string;
  code: string;
  tag: string;
  type: string;
  typeLabel: string;
  status: string;
  statusLabel: string;
  location: string;
  area: string;
  validityDate: string | null;
  companyName: string | null;
  inspectionCount: number;
  lastInspectionAt: string | null;
  /** última inspeção ou, sem inspeção, o cadastro: ordena a lista como no site */
  lastActivityAt: string | null;
};

export function toScaffoldSummary(scaffold: {
  id: string;
  code: string;
  tag: string;
  type: string;
  status: string;
  location: string;
  area: string;
  validity_date?: DateLike;
  tenantCompany?: { name: string } | null;
  created_at?: DateLike;
  _count?: { inspections: number };
  inspections?: { date: DateLike }[];
}): MobileScaffoldSummary {
  return {
    id: scaffold.id,
    code: scaffold.code,
    tag: scaffold.tag,
    type: scaffold.type,
    typeLabel: getScaffoldTypeLabel(scaffold.type),
    status: scaffold.status,
    statusLabel: humanizeCode(scaffold.status),
    location: scaffold.location,
    area: scaffold.area,
    validityDate: iso(scaffold.validity_date),
    companyName: scaffold.tenantCompany?.name ?? null,
    inspectionCount: scaffold._count?.inspections ?? 0,
    lastInspectionAt: iso(scaffold.inspections?.[0]?.date),
    lastActivityAt: iso(scaffold.inspections?.[0]?.date) ?? iso(scaffold.created_at),
  };
}

export function toScaffoldDetail(scaffold: {
  id: string;
  code: string;
  tag: string;
  type: string;
  status: string;
  location: string;
  area: string;
  height: number;
  width?: number | null;
  length?: number | null;
  max_load?: number | null;
  responsible: string;
  company?: string | null;
  notes?: string | null;
  validity_date?: DateLike;
  location_description?: string | null;
  inspections: {
    id: string;
    date: DateLike;
    inspector_name: string;
    result: string;
    validity_days: number;
  }[];
  nonConformities: { status: string }[];
}, now: Date = new Date()) {
  const openNonConformities = scaffold.nonConformities.filter((nc) =>
    isActiveNonConformityStatus(nc.status),
  ).length;

  return {
    ...toScaffoldSummary({
      ...scaffold,
      _count: { inspections: scaffold.inspections.length },
    }),
    height: scaffold.height,
    width: scaffold.width ?? null,
    length: scaffold.length ?? null,
    maxLoad: scaffold.max_load ?? null,
    responsible: scaffold.responsible,
    mountingCompany: scaffold.company ?? null,
    notes: scaffold.notes ?? null,
    locationDescription: scaffold.location_description ?? null,
    openNonConformities,
    inspections: scaffold.inspections.map((inspection) => {
      const status = inspection.date
        ? getEffectiveInspectionStatus(
            inspection.result,
            inspection.date instanceof Date ? inspection.date : new Date(inspection.date),
            inspection.validity_days,
            now,
          )
        : inspection.result;
      return {
        id: inspection.id,
        date: iso(inspection.date),
        inspectorName: inspection.inspector_name,
        result: inspection.result,
        resultLabel: getInspectionResultLabel(inspection.result),
        status,
        statusLabel:
          status === inspection.result
            ? getInspectionResultLabel(inspection.result)
            : humanizeCode(status),
        validityDays: inspection.validity_days,
      };
    }),
  };
}

const DAY_MS = 24 * 60 * 60 * 1_000;

/** Números do painel do app, calculados com o status efetivo (vencido na leitura). */
export function buildMobileDashboard(
  scaffolds: MobileScaffoldSummary[],
  now: Date = new Date(),
) {
  const count = (status: string) =>
    scaffolds.filter((scaffold) => scaffold.status === status).length;

  const expiringSoon = scaffolds
    .filter((scaffold) => {
      if (scaffold.status !== "liberado" || !scaffold.validityDate) return false;
      const diff = new Date(scaffold.validityDate).getTime() - now.getTime();
      return diff >= 0 && diff <= 3 * DAY_MS;
    })
    .sort(
      (a, b) =>
        new Date(a.validityDate ?? 0).getTime() -
        new Date(b.validityDate ?? 0).getTime(),
    );

  return {
    totals: {
      total: scaffolds.length,
      liberado: count("liberado"),
      vencido: count("vencido"),
      pendenteLiberacao: count("pendente_liberacao"),
      emMontagem: count("em_montagem"),
      reprovado: count("reprovado"),
      interditado: count("interditado"),
    },
    expiringSoon: expiringSoon.slice(0, 10),
  };
}

export type MobileInspectionSummary = {
  id: string;
  scaffoldId: string;
  scaffoldCode: string;
  location: string;
  area: string;
  companyName: string | null;
  date: string | null;
  inspectorName: string;
  result: string;
  resultLabel: string;
  status: string;
  statusLabel: string;
  validityDays: number;
  validUntil: string | null;
  nonConformingItems: number;
  photoCount: number;
  signatureCount: number;
};

export function toInspectionSummary(
  inspection: {
    id: string;
    scaffold_id: string;
    scaffold_code: string;
    date: DateLike;
    inspector_name: string;
    result: string;
    validity_days: number;
    photos?: string[];
    scaffold?: { code: string; location: string; area: string; tenantCompany?: { name: string } | null } | null;
    _count?: { checklist?: number; signatures?: number };
  },
  now: Date = new Date(),
): MobileInspectionSummary {
  const date = inspection.date ? (inspection.date instanceof Date ? inspection.date : new Date(inspection.date)) : null;
  const status = date
    ? getEffectiveInspectionStatus(inspection.result, date, inspection.validity_days, now)
    : inspection.result;
  const validUntil =
    date && inspection.result !== "reprovado" && inspection.validity_days > 0
      ? new Date(date.getTime() + inspection.validity_days * DAY_MS).toISOString()
      : null;
  return {
    id: inspection.id,
    scaffoldId: inspection.scaffold_id,
    scaffoldCode: inspection.scaffold?.code ?? inspection.scaffold_code,
    location: inspection.scaffold?.location ?? "",
    area: inspection.scaffold?.area ?? "",
    companyName: inspection.scaffold?.tenantCompany?.name ?? null,
    date: iso(date),
    inspectorName: inspection.inspector_name,
    result: inspection.result,
    resultLabel: getInspectionResultLabel(inspection.result),
    status,
    statusLabel:
      status === inspection.result
        ? getInspectionResultLabel(inspection.result)
        : humanizeCode(status),
    validityDays: inspection.validity_days,
    validUntil,
    nonConformingItems: inspection._count?.checklist ?? 0,
    photoCount: inspection.photos?.length ?? 0,
    signatureCount: inspection._count?.signatures ?? 0,
  };
}
