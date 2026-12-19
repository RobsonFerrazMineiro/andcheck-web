"use client";

import { NotificationBulkActions } from "@/components/notifications/notification-bulk-actions";
import { NotificationListActions } from "@/components/notifications/notification-list-actions";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import {
  ActiveFilterChips,
  MultiSelectFilter,
  type ActiveFilterChip,
} from "@/components/shared/multi-select-filter";
import { ShowMoreButton } from "@/components/shared/show-more-button";
import { Input } from "@/components/ui/input";
import { usePagedList } from "@/hooks/use-paged-list";
import { summarizeSelection, toggleSelection } from "@/lib/filter-selection";
import { Badge } from "@/components/ui/badge";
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
import {
  filtersFromLegacyParam,
  groupNotificationsByDay,
  matchesNotificationFilters,
  NOTIFICATION_GROUP_OPTIONS,
  NOTIFICATION_READ_OPTIONS,
  NOTIFICATION_SEVERITY_OPTIONS,
  notificationGroupLabel,
  type NotificationListFilters,
} from "@/lib/notifications/list";
import { cn } from "@/lib/utils";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";
import { Bell, Search } from "lucide-react";
import { useState } from "react";
import Link from "next/link";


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

  const [filters, setFilters] = useState<NotificationListFilters>(() =>
    filtersFromLegacyParam(filter),
  );
  const activeCount = notifications.filter(
    (notification) => notification.status !== "ARCHIVED",
  ).length;
  const filtered = notifications.filter((notification) =>
    matchesNotificationFilters(notification, filters),
  );
  const paged = usePagedList(filtered, JSON.stringify(filters));

  const readSummary = summarizeSelection(
    filters.read,
    NOTIFICATION_READ_OPTIONS,
    "Lidas e não lidas",
  );
  const severitySummary = summarizeSelection(
    filters.severity,
    NOTIFICATION_SEVERITY_OPTIONS,
    "Todas gravidades",
  );
  const groupSummary = summarizeSelection(
    filters.group,
    NOTIFICATION_GROUP_OPTIONS,
    "Todos tipos",
  );
  const optionLabel = (
    options: readonly { value: string; label: string }[],
    value: string,
  ) => options.find((option) => option.value === value)?.label ?? value;
  const chipsFor = (
    key: "read" | "severity" | "group",
    options: readonly { value: string; label: string }[],
  ): ActiveFilterChip[] =>
    filters[key].map((value) => ({
      key: `${key}:${value}`,
      label: optionLabel(options, value),
      onRemove: () =>
        setFilters((current) => ({
          ...current,
          [key]: toggleSelection(current[key], value),
        })),
    }));
  const activeChips: ActiveFilterChip[] = [
    ...(filters.search
      ? [
          {
            key: "search",
            label: `Busca: ${filters.search}`,
            onRemove: () =>
              setFilters((current) => ({ ...current, search: "" })),
          },
        ]
      : []),
    ...chipsFor("read", NOTIFICATION_READ_OPTIONS),
    ...chipsFor("severity", NOTIFICATION_SEVERITY_OPTIONS),
    ...chipsFor("group", NOTIFICATION_GROUP_OPTIONS),
  ];
  function clearAllFilters() {
    setFilters({ search: "", read: [], severity: [], group: [] });
  }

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
        description="Filtre o histórico por situação, gravidade ou tipo."
        summary={`${filtered.length}/${activeCount} · ${readSummary} · ${severitySummary} · ${groupSummary}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${activeCount}`}
          contentClassName="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_170px_170px_170px]"
        >
          <FilterField label="Busca">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/50" />
              <Input
                placeholder="Buscar por andaime, NC, documento ou empresa..."
                value={filters.search}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    search: event.target.value,
                  }))
                }
                className={control.inputSmWithIcon}
              />
            </div>
          </FilterField>
          <FilterField label="Situação">
            <MultiSelectFilter
              label="Situação"
              options={NOTIFICATION_READ_OPTIONS}
              selected={filters.read}
              onChange={(read) => setFilters((current) => ({ ...current, read }))}
              emptyLabel="Lidas e não lidas"
            />
          </FilterField>
          <FilterField label="Gravidade">
            <MultiSelectFilter
              label="Gravidade"
              options={NOTIFICATION_SEVERITY_OPTIONS}
              selected={filters.severity}
              onChange={(severity) =>
                setFilters((current) => ({ ...current, severity }))
              }
              emptyLabel="Todas gravidades"
            />
          </FilterField>
          <FilterField label="Tipo">
            <MultiSelectFilter
              label="Tipo"
              options={NOTIFICATION_GROUP_OPTIONS}
              selected={filters.group}
              onChange={(group) => setFilters((current) => ({ ...current, group }))}
              emptyLabel="Todos tipos"
            />
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      <ActiveFilterChips chips={activeChips} onClearAll={clearAllFilters} />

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
            <>
              {groupNotificationsByDay(paged.visible).map((dayGroup) => (
                <div key={dayGroup.key} className="space-y-3">
                  <h3
                    className={`${typography.pageEyebrow} pt-1 text-muted-foreground first:pt-0`}
                  >
                    {dayGroup.label}
                  </h3>
                  {dayGroup.items.map((notification) => {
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
                              {notificationGroupLabel(notification)}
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
                  })}
                </div>
              ))}
              <ShowMoreButton
                shown={paged.shown}
                total={paged.total}
                hasMore={paged.hasMore}
                onShowMore={paged.showMore}
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function severityLabel(severity: string) {
  if (severity === "CRITICAL") return "Crítica";
  if (severity === "WARNING") return "Atenção";
  if (severity === "SUCCESS") return "Sucesso";
  return "Info";
}
