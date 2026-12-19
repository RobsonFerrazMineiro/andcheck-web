"use client";

import { format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileClock,
  Search,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { MultiSelectFilter } from "@/components/shared/multi-select-filter";
import type { HistoryEvent, HistoryEventDetail, HistoryEventType } from "@/components/shared/audit-timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { control, surface, typography } from "@/lib/design-system";
import { humanizeCode } from "@/lib/human-readable";
import type { SemanticTone } from "@/lib/semantic-tones";

export type AuditRow = {
  id: string;
  userName: string | null;
  userRole: string | null;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  action: string;
  description: string;
  oldValue: unknown;
  newValue: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  sessionId: string | null;
  browserName: string | null;
  osName: string | null;
  deviceType: string | null;
  workspaceId: string | null;
  companyId: string | null;
  createdAt: string;
};

type Filters = {
  search: string;
  action: string[];
  entityType: string[];
  user: string;
  company: string;
  workspace: string;
  status: string;
  scaffoldTag: string;
  dateFrom: string;
  dateTo: string;
  order: "asc" | "desc";
};

const ENTITY_LABELS: Record<string, string> = {
  COMPANY: "Empresa",
  USER: "Usuário",
  WORKSPACE: "Workspace",
  SCAFFOLD: "Andaime",
  INSPECTION: "Inspeção",
  DOCUMENT: "Documento técnico",
  SIGNATURE: "Assinatura",
  PDF: "PDF",
  QR_CODE: "Status do andaime",
  SETTINGS: "Configuração",
  NON_CONFORMITY: "Não conformidade",
  NOTIFICATION: "Notificação",
};


type EventTone = SemanticTone;

const AUDIT_GROUPS = [
  { value: "all", label: "Todos" },
  { value: "USER", label: "Usuários" },
  { value: "COMPANY", label: "Empresas" },
  { value: "WORKSPACE", label: "Workspaces" },
  { value: "SCAFFOLD", label: "Andaimes" },
  { value: "INSPECTION", label: "Inspeções" },
  { value: "NON_CONFORMITY", label: "Não Conformidades" },
  { value: "DOCUMENT", label: "Documentação" },
  { value: "NOTIFICATION", label: "Notificações" },
  { value: "QR_CODE", label: "Consultas" },
];

const ENTITY_ARTICLES: Record<string, string> = {
  COMPANY: "a empresa",
  USER: "o usuário",
  WORKSPACE: "o workspace",
  SCAFFOLD: "o andaime",
  INSPECTION: "a inspeção",
  DOCUMENT: "o documento técnico",
  SIGNATURE: "a assinatura",
  PDF: "o PDF",
  QR_CODE: "o status do andaime",
  SETTINGS: "a configuração",
  NON_CONFORMITY: "a não conformidade",
  NOTIFICATION: "a notificação",
};

const ACTION_FILTERS = [
  ["LOGIN", "Login (e tentativas)"],
  ["LOGOUT", "Logout"],
  ["CREATE", "Criação"],
  ["UPDATE", "Atualização"],
  ["STATUS_CHANGE", "Alteração de status"],
  ["ROLE_CHANGE", "Alteração de perfil"],
  ["COMPLETE", "Conclusão"],
  ["UPLOAD", "Upload"],
  ["DOWNLOAD", "Download"],
  ["GENERATE_PDF", "Geração de PDF"],
  ["VIEW_QR", "Consulta"],
  ["DELETE", "Remoção"],
  ["NOTIFICATION_CREATED", "Notificação gerada"],
  ["NOTIFICATION_READ", "Notificação lida"],
  ["NOTIFICATION_ARCHIVED", "Notificação arquivada"],
  ["NOTIFICATION_EMAIL_RESENT", "Reenvio de e-mail"],
] as const;

const ACTION_OPTIONS = ACTION_FILTERS.map(([value, label]) => ({ value, label }));
const ENTITY_OPTIONS = AUDIT_GROUPS.filter((group) => group.value !== "all");

function buildHref(filters: Filters, page: number) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else if (value) {
      params.set(key, value);
    }
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/auditoria?${query}` : "/auditoria";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function labelEntity(entityType: string) {
  return ENTITY_LABELS[entityType] ?? humanizeCode(entityType);
}

function getRecordString(value: unknown, key: string) {
  if (!isPlainObject(value)) return null;
  const item = value[key];
  return typeof item === "string" ? item : null;
}

function getEventMeta(row: AuditRow): {
  label: string;
  shortLabel: string;
  tone: EventTone;
} {
  const newStatus = getRecordString(row.newValue, "status");
  const oldStatus = getRecordString(row.oldValue, "status");

  if (row.action === "VIEW_QR") {
    return { label: "Consultou status", shortLabel: "CONSULTA", tone: "neutral" };
  }
  if (row.action === "ROLE_CHANGE") {
    return { label: "Alterou perfil", shortLabel: "ALTERAÇÃO DE PERFIL", tone: "warning" };
  }
  if (row.action === "NOTIFICATION_CREATED") {
    return { label: "Gerou notificação", shortLabel: "NOTIFICAÇÃO", tone: "neutral" };
  }
  if (row.action === "NOTIFICATION_READ") {
    return { label: "Leu notificação", shortLabel: "LEITURA", tone: "success" };
  }
  if (row.action === "NOTIFICATION_ARCHIVED") {
    return { label: "Arquivou notificação", shortLabel: "ARQUIVAMENTO", tone: "disabled" };
  }
  if (row.action === "NOTIFICATION_EMAIL_RESENT") {
    return { label: "Reenviou e-mail", shortLabel: "REENVIO", tone: "warning" };
  }
  if (row.action === "STATUS_CHANGE") {
    if (row.entityType === "NON_CONFORMITY") {
      if (newStatus === "PENDING_VERIFICATION") {
        return { label: "Solicitou verificação", shortLabel: "VERIFICAÇÃO", tone: "warning" };
      }
      if (newStatus === "CLOSED") {
        return { label: "Verificação aprovada", shortLabel: "APROVAÇÃO", tone: "success" };
      }
      if (newStatus === "REJECTED") {
        return { label: "Verificação rejeitada", shortLabel: "REJEIÇÃO", tone: "critical" };
      }
      if (newStatus === "ASSIGNED") {
        return { label: "Reabriu a NC", shortLabel: "REABERTURA", tone: "warning" };
      }
    }
    if (row.entityType === "INSPECTION") {
      if (newStatus === "aprovado") {
        return { label: "Aprovou inspeção", shortLabel: "APROVAÇÃO", tone: "success" };
      }
      if (newStatus === "reprovado") {
        return { label: "Reprovou inspeção", shortLabel: "REPROVAÇÃO", tone: "critical" };
      }
    }
    if (newStatus === "desmontado") {
      return { label: "Desmontou andaime", shortLabel: "DESMONTAGEM", tone: "disabled" };
    }
    if (newStatus === "liberado") {
      return { label: "Liberou andaime", shortLabel: "LIBERAÇÃO", tone: "success" };
    }
    if (newStatus === "interditado") {
      return { label: "Interditou andaime", shortLabel: "INTERDIÇÃO", tone: "critical" };
    }
    if (newStatus === "reprovado") {
      return { label: "Reprovou andaime", shortLabel: "REPROVAÇÃO", tone: "critical" };
    }
    return {
      label:
        row.entityType === "SCAFFOLD"
          ? "Alterou status do andaime"
          : "Alterou status",
      shortLabel: "ALTERAÇÃO DE STATUS",
      tone: ["reprovado", "interditado", "cancelled", "CANCELLED"].includes(newStatus ?? "")
        ? "critical"
        : "warning",
    };
  }
  if (row.action === "CREATE" || row.action.endsWith("_CREATED")) {
    if (row.entityType === "USER") return { label: "Criou usuário", shortLabel: "CRIAÇÃO", tone: "success" };
    if (row.entityType === "COMPANY") return { label: "Criou empresa", shortLabel: "CRIAÇÃO", tone: "success" };
    if (row.entityType === "WORKSPACE") return { label: "Criou workspace", shortLabel: "CRIAÇÃO", tone: "success" };
    if (row.entityType === "SCAFFOLD") return { label: "Criou andaime", shortLabel: "CRIAÇÃO", tone: "success" };
    if (row.entityType === "INSPECTION") return { label: "Criou inspeção", shortLabel: "CRIAÇÃO", tone: "success" };
    if (row.entityType === "NON_CONFORMITY") return { label: "Criou a NC", shortLabel: "CRIAÇÃO", tone: "success" };
    return { label: "Criou registro", shortLabel: "CRIAÇÃO", tone: "success" };
  }
  if (row.action === "UPDATE" || row.action.endsWith("_UPDATED")) {
    if (row.action === "COMPANY_LOGO_UPDATED") {
      return { label: "Atualizou logo", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    }
    if (row.entityType === "USER") return { label: "Atualizou usuário", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    if (row.entityType === "COMPANY") return { label: "Atualizou empresa", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    if (row.entityType === "WORKSPACE") return { label: "Atualizou workspace", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    if (row.entityType === "SCAFFOLD") return { label: "Atualizou andaime", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    if (row.entityType === "NON_CONFORMITY") return { label: "Atualizou a NC", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
    return { label: "Atualizou registro", shortLabel: "ATUALIZAÇÃO", tone: "warning" };
  }
  if (row.entityType === "INSPECTION" && newStatus === "aprovado") {
    return { label: "Aprovou inspeção", shortLabel: "APROVAÇÃO", tone: "success" };
  }
  if (row.entityType === "INSPECTION" && (newStatus === "reprovado" || oldStatus === "aprovado")) {
    return { label: "Reprovou inspeção", shortLabel: "REPROVAÇÃO", tone: "critical" };
  }
  if (row.entityType === "NON_CONFORMITY" && ["CLOSED", "closed"].includes(newStatus ?? "")) {
    return { label: "Encerrou não conformidade", shortLabel: "ENCERRAMENTO", tone: "success" };
  }
  if (["DELETE", "CANCELLED", "CANCEL"].includes(row.action)) {
    return { label: "Removeu registro", shortLabel: "REMOÇÃO", tone: "critical" };
  }
  if (row.action === "COMPLETE") {
    return { label: "Concluiu etapa", shortLabel: "CONCLUSÃO", tone: "success" };
  }
  return {
    label: humanizeCode(row.action).toLocaleLowerCase("pt-BR"),
    shortLabel: humanizeCode(row.action),
    tone: "disabled",
  };
}

function labelAction(rowOrAction: AuditRow | string) {
  if (typeof rowOrAction === "string") return humanizeCode(rowOrAction);
  return getEventMeta(rowOrAction).label;
}

function entityDisplay(row: AuditRow) {
  const label = row.entityLabel ?? row.entityId ?? "-";

  switch (row.entityType) {
    case "USER":
      return `Usuário ${label}`;
    case "SCAFFOLD":
      return `Andaime ${label}`;
    case "INSPECTION":
      return `Inspeção ${label}`;
    case "DOCUMENT":
      return `Documento técnico ${label}`;
    case "SIGNATURE":
      return `Assinatura ${label}`;
    case "PDF":
      return `PDF da inspeção ${label}`;
    case "QR_CODE":
      return `Status do andaime ${label}`;
    case "NON_CONFORMITY":
      return `Não conformidade ${label}`;
    case "NOTIFICATION":
      return `Notificação ${label}`;
    case "SETTINGS":
      return `Configuração ${label}`;
    default:
      return `${labelEntity(row.entityType)} ${label}`;
  }
}

function companyDisplay(row: AuditRow) {
  if (row.companyId && row.workspaceId) return `${row.companyId} / ${row.workspaceId}`;
  return row.companyId ?? row.workspaceId ?? "-";
}

function friendlyDescription(row: AuditRow) {
  const actor = row.userName ?? "Sistema";
  const entityLabel = row.entityLabel ?? row.entityId ?? "registro";
  const entity = ENTITY_ARTICLES[row.entityType] ?? "o registro";

  switch (row.action) {
    case "COMPANY_CREATED":
      return `${actor} criou a empresa ${entityLabel}.`;
    case "COMPANY_UPDATED":
      return `${actor} atualizou a empresa ${entityLabel}.`;
    case "COMPANY_ACTIVATED":
      return `${actor} ativou a empresa ${entityLabel}.`;
    case "COMPANY_DEACTIVATED":
      return `${actor} desativou a empresa ${entityLabel}.`;
    case "CREATE":
      return `${actor} criou ${entity} ${entityLabel}.`;
    case "UPDATE":
      return `${actor} atualizou ${entity} ${entityLabel}.`;
    case "DELETE":
      return `${actor} removeu ${entity} ${entityLabel}.`;
    case "STATUS_CHANGE":
      if (
        row.entityType === "SCAFFOLD" &&
        getRecordString(row.newValue, "status") === "desmontado"
      ) {
        return `${actor} desmontou o andaime ${entityLabel}.`;
      }
      return `${actor} alterou o status de ${entity} ${entityLabel}.`;
    case "ROLE_CHANGE":
      return `${actor} alterou o perfil de ${entity} ${entityLabel}.`;
    case "GENERATE_PDF":
      return `${actor} gerou o PDF da inspeção ${row.entityId ?? entityLabel}.`;
    case "UPLOAD":
      return `${actor} anexou documento em ${entity} ${entityLabel}.`;
    case "SIGN":
      return `${actor} assinou ${entity} ${entityLabel}.`;
    case "COMPLETE":
      return `${actor} concluiu ${entity} ${entityLabel}.`;
    case "VIEW_QR":
      return row.userName
        ? `${actor} consultou o status do andaime ${entityLabel}.`
        : `Consulta publica ao status do andaime ${entityLabel}.`;
    case "NOTIFICATION_CREATED":
      return `${actor} gerou a notificação ${entityLabel}.`;
    case "NOTIFICATION_READ":
      return `${actor} marcou a notificação ${entityLabel} como lida.`;
    case "NOTIFICATION_ARCHIVED":
      return `${actor} arquivou a notificação ${entityLabel}.`;
    case "NOTIFICATION_EMAIL_RESENT":
      return `${actor} reenviou e-mail da notificação ${entityLabel}.`;
    case "LOGIN":
      if (isPlainObject(row.newValue) && row.newValue.failed === true) {
        return `Tentativa de login com senha incorreta para ${entityLabel}.`;
      }
      return `${actor} entrou no sistema.`;
    case "LOGOUT":
      return `${actor} saiu do sistema.`;
    default:
      return row.description.endsWith(".") ? row.description : `${row.description}.`;
  }
}

const AUDIT_TECHNICAL_KEYS = new Set([
  "id",
  "createdAt",
  "updatedAt",
  "deletedAt",
  "created_at",
  "updated_at",
  "deleted_at",
  "password",
  "passwordHash",
  "password_hash",
  "entityType",
  "entity_type",
  "tenantCompanyId",
  "tenant_company_id",
  "workspace_id",
  "userAgent",
  "sessionId",
]);

const AUDIT_RELEVANT_DETAIL_KEYS = new Set([
  "area",
  "classification",
  "code",
  "department",
  "description",
  "comment",
  "dueDate",
  "email",
  "fileName",
  "location",
  "name",
  "notes",
  "reason",
  "requiresNewInspection",
  "responsible",
  "responsibleName",
  "responsibleUserId",
  "result",
  "role",
  "roleCode",
  "scaffoldCode",
  "scaffoldReturnedToPendingRelease",
  "status",
  "tag",
  "title",
  "type",
  "validity_date",
  "validityDate",
  "validity_days",
]);

const AUDIT_VALUE_LABELS: Record<string, string> = {
  ASSIGNED: "Em correção",
  CANCELLED: "Cancelado",
  CLOSED: "Encerrada",
  IN_PROGRESS: "Em tratamento",
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  CRITICAL: "Crítica",
  OPEN: "Aberta",
  PENDING_VERIFICATION: "Aguardando verificação",
  REJECTED: "Rejeitada",
  aprovado: "Aprovado",
  aprovado_com_ressalvas: "Aprovado com ressalvas",
  desmontado: "Desmontado",
  em_montagem: "Em montagem",
  interditado: "Interditado",
  liberado: "Liberado",
  pendente_liberacao: "Pendente de liberação",
  reprovado: "Reprovado",
  tubular: "Tubular",
  vencido: "Vencido",
};

const AUDIT_DETAIL_LABELS: Record<string, string> = {
  action: "Ação",
  area: "Área",
  code: "Código",
  companyId: "Empresa",
  comment: "Observação",
  department: "Departamento",
  description: "Descrição",
  dueDate: "Prazo",
  email: "E-mail",
  name: "Nome",
  reason: "Motivo",
  requiresNewInspection: "Nova inspeção necessária",
  responsible: "Responsável",
  responsibleName: "Responsável",
  responsibleUserId: "Responsável",
  result: "Resultado",
  role: "Perfil",
  roleCode: "Perfil",
  scaffoldCode: "Andaime",
  scaffoldId: "Andaime",
  scaffoldReturnedToPendingRelease: "Andaime voltou para pendente de liberação",
  status: "Status",
  tag: "TAG",
  title: "Título",
  type: "Tipo",
  userName: "Usuário",
  validityDate: "Validade",
  workspaceId: "Workspace",
};

function auditDetailLabel(key: string) {
  return AUDIT_DETAIL_LABELS[key] ?? humanizeCode(key);
}

function auditValueLabel(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (value instanceof Date) return format(value, "dd/MM/yyyy HH:mm");
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return format(date, "dd/MM/yyyy HH:mm");
    }
    return AUDIT_VALUE_LABELS[value] ?? humanizeCode(value);
  }
  if (Array.isArray(value)) return `${value.length} item(ns)`;
  return "Dados registrados";
}

function auditChangedDetails(
  oldValue: unknown,
  newValue: unknown,
): HistoryEventDetail[] {
  if (!isPlainObject(oldValue) && !isPlainObject(newValue)) return [];

  const before = isPlainObject(oldValue) ? oldValue : {};
  const after = isPlainObject(newValue) ? newValue : {};

  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
    .filter((key) => !AUDIT_TECHNICAL_KEYS.has(key))
    .filter((key) => AUDIT_RELEVANT_DETAIL_KEYS.has(key))
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .filter(
      (key) =>
        auditValueLabel(before[key]) !== "-" || auditValueLabel(after[key]) !== "-",
    )
    .filter((key) => {
      if (
        key === "requiresNewInspection" ||
        key === "scaffoldReturnedToPendingRelease"
      ) {
        return before[key] === true || after[key] === true;
      }
      return true;
    })
    .map((key) => ({
      label: auditDetailLabel(key),
      before: auditValueLabel(before[key]),
      after: auditValueLabel(after[key]),
    }))
    .slice(0, 8);
}

function auditRowType(row: AuditRow): HistoryEventType {
  const newStatus = getRecordString(row.newValue, "status");
  const description = row.description.toLocaleLowerCase("pt-BR");

  if (row.action.includes("FAIL")) return "failure";
  if (row.action.includes("SYNC")) return "sync";
  if (row.action === "CREATE" || row.action.endsWith("_CREATED")) return "create";
  if (row.action === "DELETE" || row.action.includes("REMOVED")) return "delete";
  if (row.entityType === "NON_CONFORMITY") {
    if (description.includes("respons")) return "responsible";
    if (description.includes("prazo")) return "deadline";
    if (description.includes("coment")) return "comment";
    if (description.includes("evid")) return "photo";
    if (newStatus === "CLOSED") return "inspection";
    if (newStatus === "REJECTED") return "failure";
    if (newStatus) return "status";
    return "non_conformity";
  }
  if (row.action === "STATUS_CHANGE") {
    if (["reprovado", "interditado"].includes(newStatus ?? "")) return "failure";
    if (["liberado", "aprovado"].includes(newStatus ?? "")) return "inspection";
    return "status";
  }
  if (row.action.includes("COMMENT")) return "comment";
  if (row.action.includes("DOCUMENT") || row.action === "UPLOAD") return "document";
  if (row.action.includes("SIGN")) return "signature";
  if (row.entityType === "INSPECTION") return "inspection";
  if (row.action === "UPDATE" || row.action.endsWith("_UPDATED")) return "update";
  return "update";
}

function compactHistorySummary(row: AuditRow) {
  const newStatus =
    getRecordString(row.newValue, "status") ??
    getRecordString(row.newValue, "result");
  const entity = labelEntity(row.entityType);
  const meta = getEventMeta(row);
  const description = row.description
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR");

  if (description.includes("consulta publica")) return "Consultou status";
  if (description.includes("checklist")) return "Registrou checklist";
  if (description.includes("responsavel atribuido")) return "Responsável definido";
  if (description.includes("solicitacao de verificacao")) {
    return "Solicitou verificação";
  }
  if (description.includes("correcao da nc")) {
    if (newStatus === "REJECTED") return "Verificação rejeitada";
    if (newStatus === "CLOSED") return "Verificação aprovada";
    if (newStatus === "PENDING_VERIFICATION") return "Solicitou verificação";
    return "Atualizou correção";
  }

  if (row.action === "STATUS_CHANGE" && newStatus) {
    if (row.entityType === "NON_CONFORMITY") return meta.label;
    if (row.entityType === "INSPECTION") return meta.label;
    if (row.entityType === "SCAFFOLD") return meta.label;
    return `${entity} ${auditValueLabel(newStatus)}`;
  }
  if (row.action === "COMPLETE") return `${entity} concluído`;
  if (row.action === "DELETE" || row.action.includes("REMOVED")) {
    return `${entity} removido`;
  }
  if (row.action.includes("DOCUMENT") || row.action === "UPLOAD") {
    if (row.description.toLocaleLowerCase("pt-BR").includes("evid")) {
      return "Anexou evidência";
    }
    return "Documento anexado";
  }
  if (row.action.includes("SIGN")) return "Assinatura registrada";
  if (row.action.includes("NOTIFICATION")) return getEventMeta(row).label;
  if (row.action === "CREATE" || row.action.endsWith("_CREATED")) {
    if (row.entityType === "NON_CONFORMITY") return "Criou a NC";
    return `${entity} criado`;
  }
  if (row.action === "UPDATE" || row.action.endsWith("_UPDATED")) {
    if (row.entityType === "NON_CONFORMITY") return "Atualizou a NC";
    return `${entity} atualizado`;
  }

  return getEventMeta(row).label;
}

function auditRowToHistoryEvent(row: AuditRow): HistoryEvent {
  const meta = getEventMeta(row);
  const summary = compactHistorySummary(row)
    .replace(/\bcm[a-z0-9]{18,}\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    id: row.id,
    type: auditRowType(row),
    actorName: row.userName ?? "Sistema",
    summary,
    createdAt: row.createdAt,
    tone: meta.tone,
    details: [
      { label: "Entidade", value: entityDisplay(row) },
      ...auditChangedDetails(row.oldValue, row.newValue),
    ],
    metadata: {
      browser: row.browserName,
      device: row.deviceType,
      os: row.osName,
    },
  };
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function exportRowsToExcel(rows: AuditRow[]) {
  const headers = [
    "Data/Hora",
    "Usuário",
    "Perfil",
    "Ação",
    "Entidade",
    "Descrição",
    "Empresa",
    "Workspace",
    "Navegador",
    "Sistema Operacional",
    "Dispositivo",
  ];
  const body = rows
    .map((row) =>
      [
        format(new Date(row.createdAt), "dd/MM/yyyy HH:mm:ss"),
        row.userName ?? "Sistema",
        row.userRole ?? "-",
        labelAction(row),
        entityDisplay(row),
        friendlyDescription(row),
        row.companyId ?? "-",
        row.workspaceId ?? "-",
        row.browserName ?? "-",
        row.osName ?? "-",
        row.deviceType ?? "-",
      ]
        .map((cell) => `<td>${escapeHtml(cell)}</td>`)
        .join(""),
    )
    .map((cells) => `<tr>${cells}</tr>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8" /></head><body><table><thead><tr>${headers
    .map((header) => `<th>${escapeHtml(header)}</th>`)
    .join("")}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `auditoria-${format(new Date(), "yyyyMMdd-HHmm")}.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportRowsToPdf(rows: AuditRow[]) {
  const body = rows
    .map(
      (row) => `
        <tr>
          <td>${escapeHtml(format(new Date(row.createdAt), "dd/MM/yyyy HH:mm"))}</td>
          <td>${escapeHtml(row.userName ?? "Sistema")}</td>
          <td>${escapeHtml(labelAction(row))}</td>
          <td>${escapeHtml(entityDisplay(row))}</td>
          <td>${escapeHtml(friendlyDescription(row))}</td>
          <td>${escapeHtml(companyDisplay(row))}</td>
        </tr>
      `,
    )
    .join("");
  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) return;

  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Auditoria AndCheck</title>
        <style>
          body { font-family: Arial, sans-serif; color: #111827; margin: 24px; }
          h1 { font-size: 20px; margin: 0 0 4px; }
          p { margin: 0 0 16px; color: #4b5563; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th { text-align: left; background: #f3f4f6; border: 1px solid #d1d5db; padding: 6px; }
          td { vertical-align: top; border: 1px solid #e5e7eb; padding: 6px; }
        </style>
      </head>
      <body>
        <h1>Auditoria AndCheck</h1>
        <p>${rows.length} evento(s) exportados em ${escapeHtml(format(new Date(), "dd/MM/yyyy HH:mm"))}</p>
        <table>
          <thead>
            <tr>
              <th>Data/Hora</th>
              <th>Usuário</th>
              <th>Ação</th>
              <th>Entidade</th>
              <th>Descrição</th>
              <th>Empresa/Workspace</th>
            </tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

export function AuditoriaClient({
  rows,
  exportRows,
  total,
  page,
  pageSize,
  filters,
}: {
  rows: AuditRow[];
  exportRows: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
  filters: Filters;
}) {
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const currentFilters = useMemo(() => filters, [filters]);
  const historyEvents = useMemo(
    () => rows.map(auditRowToHistoryEvent),
    [rows],
  );

  return (
    <div className="min-w-0 space-y-5">
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <FileClock className="size-4" />
            AndCheck • Auditoria
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Auditoria
          </h1>
          <p className={`mt-0.5 text-muted-foreground ${typography.sectionDescription}`}>
            {total} evento(s) registrados
          </p>
        </div>
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <Button
            type="button"
            onClick={() => exportRowsToExcel(exportRows)}
            className={typography.action}
          >
            <Download className="h-3.5 w-3.5" />
            Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => exportRowsToPdf(exportRows)}
            className={typography.action}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
          <div className={`flex h-8 items-center gap-2 px-3 ${surface.outlinedChip}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span className={`${typography.action} text-muted-foreground`}>
              Log Imutável
            </span>
          </div>
        </div>
      </div>

      <div className={`p-4 md:hidden ${surface.card}`}>
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
            <FileClock className="size-4 text-muted-foreground" />
          </div>
          <div className="min-w-0">
            <p className={`${typography.bodyStrong} text-foreground`}>
              Auditoria resumida
            </p>
            <p className={`mt-1 text-muted-foreground ${typography.sectionDescription}`}>
              {total} evento(s) encontrados. Toque em um evento para revisar os
              detalhes completos.
            </p>
          </div>
        </div>
      </div>

      <form
        action="/auditoria"
        className="hidden md:block"
      >
        <FilterShell
          title="Filtros"
          meta={`${total} evento(s)`}
          contentClassName="flex min-w-0 flex-wrap items-start gap-2"
        >
          <FilterField label="Busca" className="w-full sm:min-w-[180px] sm:flex-1 md:max-w-[260px]">
          <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
          <Input
            name="search"
            defaultValue={filters.search}
            placeholder="Buscar descrição, usuário ou entidade..."
            className={control.inputSmWithIcon}
          />
          </div>
          </FilterField>
        <FilterField label="Ação" className="sm:w-[170px]">
          <AuditMultiFilter
            name="action"
            label="Ação"
            options={ACTION_OPTIONS}
            initial={filters.action}
            emptyLabel="Todas ações"
          />
        </FilterField>
        <FilterField label="Entidade" className="sm:w-[150px]">
          <AuditMultiFilter
            name="entityType"
            label="Entidade"
            options={ENTITY_OPTIONS}
            initial={filters.entityType}
            emptyLabel="Todas entidades"
          />
        </FilterField>
        <FilterField label="Usuário" className="sm:w-[150px]">
        <Input
          name="user"
          defaultValue={filters.user}
          placeholder="Usuário"
          className={`w-full sm:w-[150px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Empresa" className="sm:w-[150px]">
        <Input
          name="company"
          defaultValue={filters.company}
          placeholder="Empresa"
          className={`w-full sm:w-[150px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Workspace" className="sm:w-[150px]">
        <Input
          name="workspace"
          defaultValue={filters.workspace}
          placeholder="Workspace"
          className={`w-full sm:w-[150px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Status" className="sm:w-[135px]">
        <Input
          name="status"
          defaultValue={filters.status}
          placeholder="Status"
          className={`w-full sm:w-[135px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="TAG" className="sm:w-[125px]">
        <Input
          name="scaffoldTag"
          defaultValue={filters.scaffoldTag}
          placeholder="TAG"
          className={`w-full sm:w-[125px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Início" className="sm:w-[154px]">
        <Input
          type="date"
          name="dateFrom"
          defaultValue={filters.dateFrom}
          className={`w-full sm:w-[154px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Fim" className="sm:w-[154px]">
        <Input
          type="date"
          name="dateTo"
          defaultValue={filters.dateTo}
          className={`w-full sm:w-[154px] ${control.inputSm}`}
        />
        </FilterField>
        <FilterField label="Ordenação" className="sm:w-[132px]">
        <Select name="order" defaultValue={filters.order}>
          <SelectTrigger className={`w-full sm:w-[132px] ${control.selectSm}`}>
            <SelectValue placeholder="Ordenação" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">Mais recentes</SelectItem>
            <SelectItem value="asc">Mais antigos</SelectItem>
          </SelectContent>
        </Select>
        </FilterField>
        <div className="flex w-full justify-end">
        <Button
          type="submit"
          className="min-w-40"
        >
          Filtrar
        </Button>
        </div>
        </FilterShell>
      </form>

      <div className={`min-w-0 ${surface.panel}`}>
        <div
          className={`hidden grid-cols-[132px_minmax(132px,1fr)_minmax(128px,0.9fr)_minmax(128px,0.9fr)_minmax(260px,1.8fr)_minmax(126px,0.8fr)] gap-4 lg:grid ${surface.tableHeader}`}
        >
          <span>Data</span>
          <span>Usuário</span>
          <span>Ação</span>
          <span>Entidade</span>
          <span>Descrição</span>
          <span>Contexto</span>
        </div>

        {rows.length === 0 ? (
          <div className="p-4">
            <p className={`py-8 text-center ${typography.emptyState} text-muted-foreground`}>
              Nenhum evento encontrado
            </p>
          </div>
        ) : (
          <div className={surface.listDivider}>
            {rows.map((row, index) => {
              const event = historyEvents[index];
              return (
                <div
                  key={row.id}
                  className={
                    `grid grid-cols-[1fr_auto] items-start gap-3 px-4 py-3 lg:grid-cols-[132px_minmax(132px,1fr)_minmax(128px,0.9fr)_minmax(128px,0.9fr)_minmax(260px,1.8fr)_minmax(126px,0.8fr)] lg:gap-4 ` +
                    surface.rowInteractive +
                    " " +
                    (index % 2 ? surface.rowStripedOdd : surface.rowStripedEven)
                  }
                >
                  <div>
                    <p className={`${typography.code} text-foreground`}>
                      {format(new Date(row.createdAt), "dd/MM/yyyy")}
                    </p>
                    <p className={`${typography.codeMuted} text-muted-foreground`}>
                      {format(new Date(row.createdAt), "HH:mm:ss")}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className={`truncate text-foreground ${typography.bodyStrong}`}>
                      {row.userName ?? "Sistema"}
                    </p>
                    <p className={`truncate text-muted-foreground ${typography.codeMuted}`}>
                      {row.userRole ?? "-"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 lg:hidden">
                      <span className={`${surface.outlinedChip} px-2 py-0.5 ${typography.badge} text-muted-foreground`}>
                        {labelAction(row)}
                      </span>
                      <span className={`${surface.outlinedChip} px-2 py-0.5 ${typography.bodyMuted} text-muted-foreground`}>
                        {entityDisplay(row)}
                      </span>
                    </div>
                  </div>
                  <p className={`hidden truncate text-foreground lg:block ${typography.bodyStrong}`}>
                    {labelAction(row)}
                  </p>
                  <p className={`hidden truncate text-muted-foreground lg:block ${typography.sectionDescription}`}>
                    {entityDisplay(row)}
                  </p>
                  <p className={`col-span-2 min-w-0 text-muted-foreground lg:col-span-1 ${typography.sectionDescription}`}>
                    <span className="line-clamp-2">{event?.summary || friendlyDescription(row)}</span>
                  </p>
                  <div className="hidden min-w-0 lg:block">
                    <p className={`truncate text-muted-foreground ${typography.codeMuted}`}>
                      {row.browserName ?? "Navegador não informado"}
                    </p>
                    <p className={`truncate text-muted-foreground ${typography.codeMuted}`}>
                      {row.deviceType ?? row.osName ?? "-"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className={`flex items-center justify-between ${surface.panelFooter}`}>
          <p className={`${typography.panelSubtitle} text-muted-foreground/50`}>
            Pagina {page} de {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="outline"
              size="icon-sm"
              className={page <= 1 ? "pointer-events-none opacity-40" : ""}
            >
              <Link
                href={buildHref(currentFilters, Math.max(page - 1, 1))}
                aria-disabled={page <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon-sm"
              className={page >= totalPages ? "pointer-events-none opacity-40" : ""}
            >
              <Link
                href={buildHref(currentFilters, Math.min(page + 1, totalPages))}
                aria-disabled={page >= totalPages}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

    </div>
  );
}

/**
 * Filtro de múltipla escolha dentro do formulário GET da Auditoria: cada valor
 * marcado vira um campo oculto com o mesmo nome (?action=A&action=B).
 */
function AuditMultiFilter({
  name,
  label,
  options,
  initial,
  emptyLabel,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  initial: string[];
  emptyLabel: string;
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  return (
    <>
      <MultiSelectFilter
        label={label}
        options={options}
        selected={selected}
        onChange={setSelected}
        emptyLabel={emptyLabel}
      />
      {selected.map((value) => (
        <input key={value} type="hidden" name={name} value={value} />
      ))}
    </>
  );
}
