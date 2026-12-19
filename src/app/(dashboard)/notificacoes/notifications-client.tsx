"use client";

import { NotificationBulkActions } from "@/components/notifications/notification-bulk-actions";
import { NotificationListActions } from "@/components/notifications/notification-list-actions";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterShell } from "@/components/shared/filter-shell";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  markNotificationAsRead,
  type NotificationFilter,
} from "@/lib/actions/notification-actions";
import { control, surface, typography } from "@/lib/design-system";
import {
  NOTIFICATION_ENTITY_GROUPS,
  notificationEntityPath,
} from "@/lib/notifications/catalog";
import {
  formatNotificationDateTime,
  formatNotificationTime,
  isNotificationUnread,
  notificationSummary,
} from "@/lib/notifications/format";
import { cn } from "@/lib/utils";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";
import { Bell } from "lucide-react";
import Link from "next/link";

const FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "unread", label: "Não lidas" },
  { value: "critical", label: "Críticas" },
  { value: "scaffolds", label: "Andaimes" },
  { value: "inspections", label: "Inspeções" },
  { value: "nonconformities", label: "NCs" },
  { value: "documents", label: "Documentos" },
];

export type NotificationRow = {
  id: string;
  title: string;
  message: string;
  severity: string;
  status: string;
  type: keyof typeof NOTIFICATION_ENTITY_GROUPS;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
  company: { name: string };
  workspace: { name: string } | null;
};

export function NotificationsClient({
  initialData,
  filter,
}: {
  initialData: NotificationRow[];
  filter: NotificationFilter;
}) {
  const {
    data: notifications,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineEntityCache({
    storeName: "notifications",
    initialData,
  });

  const filtered = notifications.filter((notification) =>
    matchesFilter(notification, filter),
  );

  return (
    <div className="space-y-5">
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <Bell className="size-4" />
            AndCheck • Notificações
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Notificações
          </h1>
          <p
            className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}
          >
            Alertas internos, histórico e preferências por canal.
          </p>
        </div>
        <NotificationBulkActions
          unreadCount={
            notifications.filter((item) => isNotificationUnread(item.status))
              .length
          }
          totalCount={notifications.length}
          disabled={isOfflineFallback}
        />
      </div>

      <OfflineDataNotice
        active={isOfflineFallback}
        label="notificações"
        lastCachedAt={lastCachedAt}
      />

      <MobileFilterPanel
        title="Filtros de notificação"
        description="Filtre o histórico por status ou tipo de evento."
        summary={`${filtered.length}/${notifications.length} · ${
          FILTERS.find((item) => item.value === filter)?.label ?? "Todas"
        }`}
      >
      <FilterShell
        title="Filtros"
        meta={`${filtered.length}/${notifications.length}`}
        contentClassName="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      >
        {FILTERS.map((item) => (
          <Button
            key={item.value}
            asChild
            variant={filter === item.value ? "default" : "ghost"}
            size="sm"
            className={`${control.buttonSm} px-3 ${
              filter === item.value ? "" : surface.outlinedChip
            }`}
          >
            <Link href={`/notificacoes?filter=${item.value}`}>
              {item.label}
            </Link>
          </Button>
        ))}
      </FilterShell>
      </MobileFilterPanel>

      <section className={surface.panel}>
        <div className={surface.panelHeaderSubtle}>
          <h2 className={typography.bodyStrong}>Histórico</h2>
          <p className={`mt-1 ${typography.sectionDescription} text-muted-foreground`}>
            Últimas notificações no seu escopo de acesso.
          </p>
        </div>
        <div className="space-y-3 p-4">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="Nenhuma notificação encontrada"
              description="As notificações internas aparecem aqui conforme os eventos operacionais forem registrados no seu escopo."
              className="border-dashed"
            />
          ) : (
            filtered.map((notification) => {
              const unread = isNotificationUnread(notification.status);
              const summary = notificationSummary(notification);
              const href = notificationEntityPath(
                notification.entityType,
                notification.entityId,
              );
              return (
                <div
                  key={notification.id}
                  className={cn(
                    "grid gap-3 p-4 md:grid-cols-[1fr_auto]",
                    surface.mutedInset,
                    unread && "border-l-4 border-l-primary bg-primary/5",
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {unread && <Badge>Não lida</Badge>}
                      <Badge
                        variant={
                          notification.severity === "CRITICAL"
                            ? "destructive"
                            : "outline"
                        }
                      >
                        {severityLabel(notification.severity)}
                      </Badge>
                      <Badge variant="secondary">
                        {groupLabel(notification.type)}
                      </Badge>
                      <span
                        className={`${typography.bodyMuted} text-muted-foreground`}
                        title={formatNotificationDateTime(notification.createdAt)}
                      >
                        {formatNotificationTime(notification.createdAt)}
                      </span>
                    </div>
                    <h2
                      className={cn(
                        "mt-3",
                        typography.bodyStrong,
                        !unread && "font-normal text-muted-foreground",
                      )}
                    >
                      <Link
                        href={href}
                        className="hover:underline"
                        onClick={() => {
                          if (unread) {
                            void markNotificationAsRead(notification.id).catch(
                              () => undefined,
                            );
                          }
                        }}
                      >
                        {notification.title}
                      </Link>
                    </h2>
                    {summary ? (
                      <p className={`mt-1 ${typography.sectionDescription} text-muted-foreground`}>
                        {summary}
                      </p>
                    ) : null}
                    <p className={`mt-2 ${typography.sectionDescription} text-muted-foreground`}>
                      {notification.company.name}
                      {notification.workspace?.name
                        ? ` / ${notification.workspace.name}`
                        : ""}
                    </p>
                  </div>

                  <NotificationListActions
                    id={notification.id}
                    title={notification.title}
                    href={href}
                    status={notification.status}
                    disabled={isOfflineFallback}
                  />
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

function matchesFilter(notification: NotificationRow, filter: NotificationFilter) {
  if (filter === "all") return notification.status !== "ARCHIVED";
  if (filter === "unread") {
    return !["READ", "ARCHIVED"].includes(notification.status);
  }
  if (filter === "critical") {
    return (
      notification.severity === "CRITICAL" &&
      notification.status !== "ARCHIVED"
    );
  }
  return groupLabel(notification.type).toLowerCase() === filterLabel(filter);
}

function filterLabel(filter: NotificationFilter) {
  if (filter === "scaffolds") return "andaimes";
  if (filter === "inspections") return "inspeções";
  if (filter === "nonconformities") return "ncs";
  if (filter === "documents") return "documentos";
  return filter;
}

function severityLabel(severity: string) {
  if (severity === "CRITICAL") return "Crítica";
  if (severity === "WARNING") return "Atenção";
  if (severity === "SUCCESS") return "Sucesso";
  return "Info";
}

function groupLabel(type: keyof typeof NOTIFICATION_ENTITY_GROUPS) {
  const group = NOTIFICATION_ENTITY_GROUPS[type];
  if (group === "SCAFFOLD") return "Andaimes";
  if (group === "INSPECTION") return "Inspeções";
  if (group === "NONCONFORMITY") return "NCs";
  if (group === "DOCUMENT") return "Documentos";
  return "Geral";
}
