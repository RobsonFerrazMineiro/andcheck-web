import { NOTIFICATION_ENTITY_GROUPS } from "@/lib/notifications/catalog";
import { isNotificationUnread } from "@/lib/notifications/format";

export const NOTIFICATION_READ_OPTIONS = [
  { value: "unread", label: "Não lidas" },
  { value: "read", label: "Lidas" },
] as const;

export const NOTIFICATION_SEVERITY_OPTIONS = [
  { value: "CRITICAL", label: "Crítica" },
  { value: "WARNING", label: "Atenção" },
  { value: "INFO", label: "Info" },
  { value: "SUCCESS", label: "Sucesso" },
] as const;

export const NOTIFICATION_GROUP_OPTIONS = [
  { value: "SCAFFOLD", label: "Andaimes" },
  { value: "INSPECTION", label: "Inspeções" },
  { value: "NONCONFORMITY", label: "NCs" },
  { value: "DOCUMENT", label: "Documentos" },
] as const;

export type NotificationListItem = {
  title: string;
  message: string;
  severity: string;
  status: string;
  type: string;
  entityType: string | null;
  createdAt: string;
  company: { name: string };
  workspace: { name: string } | null;
};

export type NotificationListFilters = {
  search: string;
  read: string[];
  severity: string[];
  group: string[];
};

/**
 * Grupo usado no filtro e na etiqueta. Segue o item que a notificação abre:
 * um documento de andaime abre o andaime, então fica em "Andaimes".
 */
export function notificationGroup(item: Pick<NotificationListItem, "type" | "entityType">) {
  if (item.entityType && NOTIFICATION_GROUP_OPTIONS.some((option) => option.value === item.entityType)) {
    return item.entityType;
  }
  return (NOTIFICATION_ENTITY_GROUPS as Record<string, string>)[item.type] ?? "GENERAL";
}

export function notificationGroupLabel(item: Pick<NotificationListItem, "type" | "entityType">) {
  const group = notificationGroup(item);
  return NOTIFICATION_GROUP_OPTIONS.find((option) => option.value === group)?.label ?? "Geral";
}

export function matchesNotificationFilters(
  item: NotificationListItem,
  filters: NotificationListFilters,
) {
  if (item.status === "ARCHIVED") return false;

  if (filters.read.length > 0) {
    const readState = isNotificationUnread(item.status) ? "unread" : "read";
    if (!filters.read.includes(readState)) return false;
  }
  if (filters.severity.length > 0 && !filters.severity.includes(item.severity)) {
    return false;
  }
  if (filters.group.length > 0 && !filters.group.includes(notificationGroup(item))) {
    return false;
  }

  const search = normalize(filters.search);
  if (search) {
    const haystack = normalize(
      [
        item.title,
        item.message,
        item.company.name,
        item.workspace?.name ?? "",
      ].join(" "),
    );
    if (!haystack.includes(search)) return false;
  }

  return true;
}

/** Converte o antigo ?filter= da URL nos filtros novos. */
export function filtersFromLegacyParam(value?: string | null): NotificationListFilters {
  const filters: NotificationListFilters = { search: "", read: [], severity: [], group: [] };
  if (value === "unread") filters.read = ["unread"];
  if (value === "critical") filters.severity = ["CRITICAL"];
  if (value === "scaffolds") filters.group = ["SCAFFOLD"];
  if (value === "inspections") filters.group = ["INSPECTION"];
  if (value === "nonconformities") filters.group = ["NONCONFORMITY"];
  if (value === "documents") filters.group = ["DOCUMENT"];
  return filters;
}

export type NotificationDayGroup = "today" | "yesterday" | "week" | "older";

export const NOTIFICATION_DAY_GROUP_LABELS: Record<NotificationDayGroup, string> = {
  today: "Hoje",
  yesterday: "Ontem",
  week: "Esta semana",
  older: "Mais antigas",
};

export function notificationDayGroup(
  value: string | Date,
  now: Date = new Date(),
): NotificationDayGroup {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "older";
  const days = Math.round((startOfDay(now) - startOfDay(date)) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return "week";
  return "older";
}

/** Separa uma lista já ordenada (mais recentes primeiro) em blocos por dia. */
export function groupNotificationsByDay<T extends { createdAt: string }>(
  items: readonly T[],
  now: Date = new Date(),
) {
  const groups: { key: NotificationDayGroup; label: string; items: T[] }[] = [];
  for (const item of items) {
    const key = notificationDayGroup(item.createdAt, now);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(item);
    } else {
      groups.push({ key, label: NOTIFICATION_DAY_GROUP_LABELS[key], items: [item] });
    }
  }
  return groups;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}
