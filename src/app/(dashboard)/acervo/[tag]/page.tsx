import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Construction,
  FileClock,
  FileText,
  MapPin,
  User,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ScaffoldQRCard } from "@/components/scaffold/qr-card";
import { EmptyState } from "@/components/shared/empty-state";
import {
  HistoryDrawerButton,
  type HistoryEvent,
  type HistoryEventDetail,
  type HistoryEventType,
} from "@/components/shared/audit-timeline";
import { NonConformityBadge } from "@/components/shared/non-conformity-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { getArchivedScaffoldByTag } from "@/lib/actions/scaffold-actions";
import { surface, typography } from "@/lib/design-system";
import { getDocumentTypeLabel } from "@/lib/document-types";
import { humanizeCode } from "@/lib/human-readable";
import { getInspectionResultLabel } from "@/lib/inspection-results";
import { getScaffoldTypeLabel } from "@/lib/scaffold-types";
import { getSortOrderLabel, sortByDate, type SortOrder } from "@/lib/list-order";

type ArchivedAuditLog = {
  id: string;
  entityType: string;
  action: string;
  description: string;
  userName: string | null;
  oldValue: unknown;
  newValue: unknown;
  createdAt: Date;
};

type ArchivedInspection = {
  id: string;
  date: Date;
  inspector_name: string;
  result: string;
  validity_days: number | null;
  notes: string | null;
};

type ArchivedDocument = {
  id: string;
  type: string;
  title: string;
  file_name: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_by: string | null;
  expires_at: Date | null;
  observation: string | null;
  created_at: Date;
};

type ArchivedNonConformity = {
  id: string;
  code: string;
  title: string;
  status: string;
  dueDate: Date | null;
  responsibleUser: { id: string; name: string | null; company: string | null } | null;
};

type ArchivedScaffold = {
  id: string;
  code: string;
  tag: string;
  type: string;
  status: string;
  location: string;
  area: string;
  company: string | null;
  responsible: string;
  released_at: Date | null;
  assembly_completed_at: Date | null;
  dismantled_at: Date | null;
  tenantCompany: { id: string; name: string } | null;
  workspace: { id: string; name: string } | null;
  documents: ArchivedDocument[];
  inspections: ArchivedInspection[];
  nonConformities: ArchivedNonConformity[];
};

function formatDate(value: Date | null | undefined) {
  return value ? format(value, "dd/MM/yyyy") : "-";
}

function formatDateOr(value: Date | null | undefined, fallback: string) {
  return value ? format(value, "dd/MM/yyyy") : fallback;
}

function formatBytes(value: number | null) {
  if (!value) return "-";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function getLifecycleDays({
  firstReleaseDate,
  assemblyDate,
  dismantledDate,
}: {
  firstReleaseDate: Date | null | undefined;
  assemblyDate: Date | null | undefined;
  dismantledDate: Date | null | undefined;
}) {
  const initialDate = firstReleaseDate ?? assemblyDate;
  if (!initialDate || !dismantledDate) return null;
  const start = new Date(initialDate);
  const end = new Date(dismantledDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  const days = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return days < 0 ? null : days;
}

function formatLifecycleDays(days: number | null) {
  if (days === null) return "Não calculado";
  if (days === 0) return "Menos de 1 dia";
  if (days === 1) return "1 dia";
  return `${days} dias`;
}

function getDaysInOperation({
  firstReleaseDate,
  dismantledDate,
}: {
  firstReleaseDate: Date | null | undefined;
  dismantledDate: Date | null | undefined;
}) {
  if (!firstReleaseDate || !dismantledDate) {
    return { diasOperacao: null, classificacao: null };
  }

  const start = new Date(firstReleaseDate);
  const end = new Date(dismantledDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  const diasOperacao = Math.floor(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diasOperacao < 0) {
    return { diasOperacao: null, classificacao: null };
  }

  const classificacao =
    diasOperacao <= 30
      ? "Normal"
      : diasOperacao <= 60
        ? "Atenção"
        : diasOperacao <= 90
          ? "Elevado"
          : "Crítico";

  return { diasOperacao, classificacao };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getStringField(value: unknown, field: string) {
  if (!isRecord(value)) return null;
  const item = value[field];
  return typeof item === "string" && item.trim() ? item : null;
}

function normalizedText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR");
}

function stripOperationalNoise(value: string) {
  return value
    .replace(/\bcm[a-z0-9]{18,}\b/gi, "")
    .replace(/\bNC-\d{4}-\d{4}\b/gi, "NC")
    .replace(/\bAND-(?:\d{4}-\d{4}|\d{2}-\d{5})\b/gi, "andaime")
    .replace(/\s+/g, " ")
    .replace(/\s+\./g, ".")
    .trim()
    .replace(/\.$/, "");
}

function operationalTimelineLabel(log: {
  action: string;
  entityType: string;
  description: string;
  newValue: unknown;
}) {
  const status = getStringField(log.newValue, "status");
  const description = normalizedText(log.description);

  if (description.includes("consulta publica")) return "Consultou status";
  if (description.includes("checklist")) return "Registrou checklist";
  if (description.includes("responsavel atribuido")) return "Responsável definido";
  if (description.includes("solicitacao de verificacao")) {
    return "Solicitou verificação";
  }
  if (description.includes("correcao da nc")) {
    if (status === "REJECTED") return "Verificação rejeitada";
    if (status === "CLOSED") return "Verificação aprovada";
    if (status === "PENDING_VERIFICATION") return "Solicitou verificação";
    return "Atualizou correção";
  }

  if (log.action === "CREATE" && log.entityType === "SCAFFOLD") {
    return "Criou andaime";
  }
  if (log.action === "COMPLETE" && log.entityType === "SCAFFOLD") {
    return "Concluiu montagem";
  }
  if (log.action === "STATUS_CHANGE" && status === "liberado") {
    return "Liberou andaime";
  }
  if (log.action === "STATUS_CHANGE" && status === "desmontado") {
    return "Desmontou andaime";
  }
  if (log.action === "STATUS_CHANGE" && status === "interditado") {
    return "Interditou andaime";
  }
  if (log.action === "STATUS_CHANGE" && status === "reprovado") {
    return "Reprovou andaime";
  }
  if (log.entityType === "INSPECTION" && status === "aprovado") {
    return "Aprovou inspeção";
  }
  if (log.entityType === "INSPECTION" && status === "reprovado") {
    return "Reprovou inspeção";
  }
  if (log.entityType === "NON_CONFORMITY" && log.action === "CREATE") {
    return "Criou a NC";
  }
  if (log.entityType === "NON_CONFORMITY" && status === "PENDING_VERIFICATION") {
    return "Solicitou verificação";
  }
  if (log.entityType === "NON_CONFORMITY" && status === "REJECTED") {
    return "Verificação rejeitada";
  }
  if (log.entityType === "NON_CONFORMITY" && status === "CANCELLED") {
    return "Cancelou a NC";
  }
  if (log.entityType === "NON_CONFORMITY" && status === "ASSIGNED") {
    return "Responsável definido";
  }
  if (log.entityType === "NON_CONFORMITY" && status === "CLOSED") {
    return "Encerrou a NC";
  }
  if (log.entityType === "DOCUMENT") {
    return log.action === "DELETE" ? "Removeu documento" : "Documento anexado";
  }
  return stripOperationalNoise(log.description) || "Registro atualizado";
}

const ARCHIVED_RELEVANT_DETAIL_KEYS = new Set([
  "classification",
  "comment",
  "description",
  "dismantleReason",
  "dismantleReasonDescription",
  "dueDate",
  "reason",
  "requiresNewInspection",
  "responsibleName",
  "result",
  "scaffoldReturnedToPendingRelease",
  "status",
  "title",
  "validityDate",
  "validity_date",
]);

const ARCHIVED_DETAIL_LABELS: Record<string, string> = {
  classification: "Classificação",
  comment: "Observação",
  description: "Descrição",
  dismantleReason: "Motivo da desmontagem",
  dismantleReasonDescription: "Observação",
  dueDate: "Prazo",
  reason: "Motivo",
  requiresNewInspection: "Nova inspeção necessária",
  responsibleName: "Responsável",
  result: "Resultado",
  scaffoldReturnedToPendingRelease: "Andaime voltou para pendente de liberação",
  status: "Status",
  title: "Título",
  validityDate: "Validade",
  validity_date: "Validade",
};

function archivedAuditDetailLabel(key: string) {
  return ARCHIVED_DETAIL_LABELS[key] ?? humanizeCode(key);
}

function archivedAuditValueLabel(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (value instanceof Date) return format(value, "dd/MM/yyyy HH:mm");
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return humanizeCode(value);
  if (Array.isArray(value)) return `${value.length} item(ns)`;
  return "Dados registrados";
}

function archivedAuditDetails(
  oldValue: unknown,
  newValue: unknown,
): HistoryEventDetail[] {
  if (!isRecord(oldValue) && !isRecord(newValue)) return [];

  const before = isRecord(oldValue) ? oldValue : {};
  const after = isRecord(newValue) ? newValue : {};

  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
    .filter(
      (key) =>
        ![
          "action",
          "company",
          "companyId",
          "createdAt",
          "created_at",
          "id",
          "scaffoldId",
          "scaffold_id",
          "tenantCompanyId",
          "updatedAt",
          "updated_at",
          "workspace",
          "workspaceId",
          "workspace_id",
        ].includes(key),
    )
    .filter((key) => ARCHIVED_RELEVANT_DETAIL_KEYS.has(key))
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .filter((key) => {
      if (
        key === "requiresNewInspection" ||
        key === "scaffoldReturnedToPendingRelease"
      ) {
        return before[key] === true || after[key] === true;
      }
      return true;
    })
    .filter(
      (key) =>
        !isRecord(before) ||
        Object.keys(before).length > 0 ||
        [
          "classification",
          "dismantleReason",
          "dismantleReasonDescription",
          "dueDate",
          "result",
          "status",
          "validityDate",
          "validity_date",
        ].includes(key),
    )
    .map((key) => ({
      label: archivedAuditDetailLabel(key),
      before: archivedAuditValueLabel(before[key]),
      after: archivedAuditValueLabel(after[key]),
    }))
    .slice(0, 6);
}

function archivedAuditType(log: ArchivedAuditLog): HistoryEventType {
  const status = getStringField(log.newValue, "status");
  if (log.action === "CREATE" || log.action.endsWith("_CREATED")) return "create";
  if (log.action === "DELETE" || log.action.includes("REMOVED")) return "delete";
  if (log.action === "STATUS_CHANGE") return "status";
  if (log.entityType === "INSPECTION") return "inspection";
  if (log.entityType === "NON_CONFORMITY") {
    if (status === "CLOSED") return "inspection";
    if (status === "REJECTED" || status === "CANCELLED") return "failure";
    if (status === "PENDING_VERIFICATION") return "status";
    if (status === "ASSIGNED") return "responsible";
    return "non_conformity";
  }
  if (log.entityType === "DOCUMENT") return "document";
  return "update";
}

function archivedAuditTone(log: ArchivedAuditLog) {
  const status = getStringField(log.newValue, "status");
  if (
    log.action === "DELETE" ||
    status === "reprovado" ||
    status === "interditado" ||
    status === "REJECTED" ||
    status === "CANCELLED"
  ) {
    return "critical" as const;
  }
  if (status === "liberado" || status === "aprovado" || status === "CLOSED") {
    return "success" as const;
  }
  if (log.action === "CREATE") return "success" as const;
  if (log.action === "STATUS_CHANGE" || log.action === "COMPLETE") {
    return "warning" as const;
  }
  return "neutral" as const;
}

function archivedAuditToHistoryEvent(
  log: ArchivedAuditLog,
): HistoryEvent {
  return {
    id: log.id,
    type: archivedAuditType(log),
    actorName: log.userName ?? "Sistema",
    summary: operationalTimelineLabel(log),
    createdAt: log.createdAt,
    tone: archivedAuditTone(log),
    details: archivedAuditDetails(log.oldValue, log.newValue),
  };
}

type Props = {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ ordem?: string | string[] }>;
};

export default async function AcervoDetalhePage({ params, searchParams }: Props) {
  const { tag } = await params;
  const { ordem } = await searchParams;
  const inspectionOrder: SortOrder = ordem === "antigos" ? "oldest" : "recent";
  const data = await getArchivedScaffoldByTag(decodeURIComponent(tag));
  if (!data) notFound();

  const scaffold = data.scaffold as ArchivedScaffold;
  const auditLogs = data.auditLogs as ArchivedAuditLog[];
  if (scaffold.status !== "desmontado") {
    redirect(`/andaimes/${scaffold.id}`);
  }

  const lastInspection = scaffold.inspections[0];
  getDaysInOperation({
    firstReleaseDate: scaffold.released_at,
    dismantledDate: scaffold.dismantled_at,
  });
  const lifecycleDays = getLifecycleDays({
    firstReleaseDate: scaffold.released_at,
    assemblyDate: scaffold.assembly_completed_at,
    dismantledDate: scaffold.dismantled_at,
  });
  const dismantleLog = auditLogs.find(
    (log) =>
      log.action === "STATUS_CHANGE" &&
      getStringField(log.newValue, "status") === "desmontado",
  );
  const previousStatus = getStringField(dismantleLog?.oldValue, "status");
  const lastOperationalStatus =
    previousStatus && previousStatus !== "desmontado"
      ? humanizeCode(previousStatus).toLocaleUpperCase("pt-BR")
      : "-";
  const dismantleReason =
    getStringField(dismantleLog?.newValue, "dismantleReason") ?? "-";
  const dismantleObservation =
    getStringField(dismantleLog?.newValue, "dismantleReasonDescription") ??
    "-";
  const dismantleResponsible = dismantleLog?.userName ?? "-";
  const operationalTimeline = [...auditLogs].reverse();
  const operationalHistoryEvents = operationalTimeline.map((log) =>
    archivedAuditToHistoryEvent(log),
  );
  const hdrs = await headers();
  const host = hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/acervo" aria-label="Voltar para o acervo">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <p className={`${typography.sectionLabel} text-muted-foreground`}>
            <Link href="/acervo" className="hover:text-foreground">
              Acervo de Andaimes
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">{scaffold.code}</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <HistoryDrawerButton events={operationalHistoryEvents} />
        </div>
      </div>

      <div className={`px-5 py-4 ${surface.operationalHero}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className={`${typography.pageEyebrow} mb-1 ${surface.onDarkSubtleText}`}>
              ACERVO HISTÓRICO DO ANDAIME
            </p>
            <h1 className={`${typography.pageCodeTitle} text-primary-foreground`}>
              {scaffold.code}
            </h1>
            <p className={`mt-0.5 ${typography.sectionDescription} ${surface.onDarkMutedText}`}>
              {scaffold.location}
            </p>
          </div>
          <div className="shrink-0 space-y-1 text-left sm:text-right">
            <StatusBadge status={scaffold.status} size="xl" />
            <p className={`${typography.sectionLabel} ${surface.onDarkSubtleText}`}>
              {scaffold.dismantled_at
                ? `Arquivado em ${formatDate(scaffold.dismantled_at)}`
                : "Registro arquivado"}
            </p>
          </div>
        </div>
      </div>

      <LifecycleStrip
        assemblyDate={scaffold.assembly_completed_at}
        releaseDate={scaffold.released_at}
        lastInspectionDate={lastInspection?.date}
        dismantledDate={scaffold.dismantled_at}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <ArchiveCard title="Dados do Andaime" icon={Construction}>
          <ArchiveRow icon={MapPin} label="Área" value={scaffold.area} />
          <ArchiveRow
            icon={Construction}
            label="Tipo do Andaime"
            value={getScaffoldTypeLabel(scaffold.type)}
          />
          <ArchiveRow
            icon={Building2}
            label="Empresa"
            value={scaffold.tenantCompany?.name ?? scaffold.company ?? "-"}
          />
          <ArchiveRow
            icon={Building2}
            label="Workspace"
            value={scaffold.workspace?.name ?? "-"}
          />
          <ArchiveRow
            icon={FileClock}
            label="Último Status Operacional"
            value={lastOperationalStatus}
          />
          <ArchiveRow
            icon={User}
            label="Responsável"
            value={scaffold.responsible}
          />
        </ArchiveCard>

        <ArchiveCard title="Datas" icon={Calendar}>
          <ArchiveRow
            icon={Calendar}
            label="Montagem"
            value={formatDateOr(scaffold.assembly_completed_at, "Data não registrada")}
          />
          <ArchiveRow
            icon={CheckCircle2}
            label="Primeira Liberação"
            value={formatDateOr(scaffold.released_at, "Sem liberação registrada")}
          />
          <ArchiveRow
            icon={ClipboardCheck}
            label="Última Inspeção"
            value={formatDateOr(lastInspection?.date, "Sem inspeção registrada")}
          />
          <ArchiveRow
            icon={Clock}
            label="Desmontagem"
            value={formatDateOr(scaffold.dismantled_at, "Data não registrada")}
          />
        </ArchiveCard>

        <ArchiveCard title="Desmontagem" icon={Wrench}>
          <ArchiveRow
            icon={Calendar}
            label="Data"
            value={formatDateOr(scaffold.dismantled_at, "Data não registrada")}
          />
          <ArchiveRow
            icon={User}
            label="Responsável"
            value={dismantleResponsible}
          />
          <ArchiveRow icon={Wrench} label="Motivo" value={dismantleReason} />
          <ArchiveRow
            icon={FileText}
            label="Observações"
            value={dismantleObservation}
          />
        </ArchiveCard>

        <ArchiveCard title="Resumo Histórico" icon={FileClock}>
          <ArchiveRow
            icon={ClipboardCheck}
            label="Inspeções"
            value={String(scaffold.inspections.length)}
          />
          <ArchiveRow
            icon={AlertTriangle}
            label="NCs"
            value={String(scaffold.nonConformities.length)}
          />
          <ArchiveRow
            icon={FileText}
            label="Documentos"
            value={String(scaffold.documents.length)}
          />
          <ArchiveRow
            icon={Clock}
            label="Tempo de Vida"
            value={formatLifecycleDays(lifecycleDays)}
          />
        </ArchiveCard>
      </div>

      <ArchiveCard title="Última Inspeção" icon={ClipboardCheck}>
        {!lastInspection ? (
          <EmptyLine icon={ClipboardCheck} text="Nenhuma inspeção registrada." />
        ) : (
          <>
            <ArchiveRow
              icon={Calendar}
              label="Data"
              value={formatDate(lastInspection.date)}
            />
            <ArchiveRow
              icon={CheckCircle2}
              label="Resultado"
              value={getInspectionResultLabel(lastInspection.result)}
            />
            <ArchiveRow
              icon={User}
              label="Inspetor"
              value={lastInspection.inspector_name}
            />
          </>
        )}
      </ArchiveCard>

      <ArchiveCard
        title="Histórico de Inspeções"
        icon={ClipboardCheck}
        extra={
          <span className="flex items-center gap-3">
            {scaffold.inspections.length > 1 && (
              <Link
                href={`?ordem=${inspectionOrder === "oldest" ? "recentes" : "antigos"}`}
                scroll={false}
                className="inline-flex items-center gap-1 underline-offset-2 hover:text-foreground hover:underline"
                title="Inverter ordem"
              >
                <ArrowDownUp className="size-3" />
                {getSortOrderLabel(inspectionOrder)} primeiro
              </Link>
            )}
            <span>{scaffold.inspections.length} registro(s)</span>
          </span>
        }
      >
        {scaffold.inspections.length === 0 ? (
          <EmptyLine icon={ClipboardCheck} text="Nenhuma inspeção registrada." />
        ) : (
          <div className={surface.listDivider}>
            {sortByDate(
              scaffold.inspections,
              (inspection) => inspection.date,
              inspectionOrder,
            ).map((inspection) => (
              <Link
                key={inspection.id}
                href={`/inspecoes/${inspection.id}`}
                className={`grid gap-2 px-4 py-3 md:grid-cols-4 md:items-center ${surface.rowInteractive}`}
              >
                <p className={`${typography.bodyStrong} text-foreground`}>
                  {inspection.inspector_name}
                </p>
                <p className={`${typography.codeMuted} text-muted-foreground`}>
                  {formatDate(inspection.date)}
                </p>
                <div>
                  <StatusBadge status={inspection.result} />
                </div>
                <p className={`truncate ${typography.sectionDescription} text-muted-foreground`}>
                  {inspection.notes ?? "-"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </ArchiveCard>

      <ArchiveCard
        title="Não Conformidades"
        icon={AlertTriangle}
        extra={`${scaffold.nonConformities.length} registro(s)`}
      >
        {scaffold.nonConformities.length === 0 ? (
          <EmptyLine icon={AlertTriangle} text="Nenhuma não conformidade vinculada." />
        ) : (
          <div className={surface.listDivider}>
            {scaffold.nonConformities.map((nc) => (
              <Link
                key={nc.id}
                href={`/nao-conformidades/${nc.id}`}
                className={`grid gap-2 px-4 py-3 md:grid-cols-5 md:items-center ${surface.rowInteractive}`}
              >
                <p className={`${typography.code} text-foreground`}>
                  {nc.code}
                </p>
                <p className={`truncate ${typography.sectionDescription} text-foreground`}>
                  {nc.title}
                </p>
                <NonConformityBadge value={nc.status} size="xs" />
                <p className={`${typography.codeMuted} text-muted-foreground`}>
                  {formatDate(nc.dueDate)}
                </p>
                <p className={`truncate ${typography.sectionDescription} text-muted-foreground`}>
                  {nc.responsibleUser?.name ?? "-"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </ArchiveCard>

      <ArchiveCard
        title="Documentação Técnica"
        icon={FileText}
        extra={`${scaffold.documents.length} documento(s)`}
      >
        {scaffold.documents.length === 0 ? (
          <EmptyLine icon={FileText} text="Nenhum documento técnico vinculado." />
        ) : (
          <div className={surface.listDivider}>
            {scaffold.documents.map((document) => (
              <div
                key={document.id}
                className="grid gap-2 px-4 py-3 md:grid-cols-5 md:items-center"
              >
                <p className={`${typography.bodyStrong} truncate text-foreground`}>
                  {document.title}
                </p>
                <p className={`${typography.sectionDescription} text-muted-foreground`}>
                  {getDocumentTypeLabel(document.type)}
                </p>
                <p className={`truncate ${typography.sectionDescription} text-muted-foreground`}>
                  {document.file_name}
                </p>
                <p className={`${typography.codeMuted} text-muted-foreground`}>
                  {formatBytes(document.file_size)}
                </p>
                <p className={`${typography.codeMuted} text-muted-foreground`}>
                  {formatDate(document.expires_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </ArchiveCard>

      <ScaffoldQRCard
        scaffoldCode={scaffold.code}
        tag={scaffold.tag}
        origin={origin}
        title="CONSULTA PÚBLICA"
        helperText="Ao escanear, será exibido o registro histórico do andaime desmontado, incluindo status, validade final, inspeções e documentação disponível."
      />
    </div>
  );
}

function ArchiveCard({
  title,
  icon: Icon,
  extra,
  children,
}: {
  title: string;
  icon: React.ElementType;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={surface.panel}>
      <div className={`flex items-center justify-between ${surface.panelHeaderMuted}`}>
        <div className="flex items-center gap-2">
          <Icon className="size-3.5 text-muted-foreground/60" />
          <h2 className={`${typography.panelTitle} text-foreground`}>
            {title}
          </h2>
        </div>
        {extra && (
          <span className={`${typography.codeMuted} text-muted-foreground`}>
            {extra}
          </span>
        )}
      </div>
      <div className={surface.listDivider}>{children}</div>
    </section>
  );
}

function ArchiveRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Icon className="size-3.5 shrink-0 text-muted-foreground/40" />
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <p className={`shrink-0 ${typography.sectionLabel} text-muted-foreground`}>
          {label}
        </p>
        <p className={`${typography.bodyStrong} truncate text-right text-foreground`}>
          {value}
        </p>
      </div>
    </div>
  );
}

function EmptyLine({
  icon: Icon,
  text,
}: {
  icon: LucideIcon;
  text: string;
}) {
  return (
    <EmptyState
      icon={Icon}
      title={text.replace(/\.$/, "")}
      description="Os registros deste bloco aparecerão aqui conforme o histórico operacional for consolidado."
      className={surface.panelEmptyStatePadded}
    />
  );
}

function LifecycleStrip({
  assemblyDate,
  releaseDate,
  lastInspectionDate,
  dismantledDate,
}: {
  assemblyDate: Date | null | undefined;
  releaseDate: Date | null | undefined;
  lastInspectionDate: Date | null | undefined;
  dismantledDate: Date | null | undefined;
}) {
  const items = [
    { label: "Montagem", value: formatDateOr(assemblyDate, "Não registrada") },
    { label: "Liberação", value: formatDateOr(releaseDate, "Não registrada") },
    {
      label: "Última Inspeção",
      value: formatDateOr(lastInspectionDate, "Não registrada"),
    },
    { label: "Desmontagem", value: formatDateOr(dismantledDate, "Não registrada") },
  ];

  return (
    <section className={`px-4 py-4 ${surface.card}`}>
      <div className="grid gap-4 md:grid-cols-4">
        {items.map((item, index) => (
          <div key={item.label} className="relative flex gap-3 md:block">
            {index < items.length - 1 && (
              <div className="absolute left-[5px] top-4 h-[calc(100%+1rem)] w-px bg-border md:left-[calc(50%+0.375rem)] md:top-2 md:h-px md:w-[calc(100%-0.75rem)]" />
            )}
            <div className="relative z-10 mt-1 size-3 shrink-0 rounded-full border-2 border-sidebar-primary bg-card md:mx-auto md:mt-0" />
            <div className="md:mt-3 md:text-center">
              <p className={`${typography.sectionLabel} text-muted-foreground`}>
                {item.label}
              </p>
              <p className={`mt-1 ${typography.code} text-foreground`}>
                {item.value}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
