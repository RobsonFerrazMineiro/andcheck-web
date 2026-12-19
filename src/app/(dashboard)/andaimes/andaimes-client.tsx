"use client";

import { differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  Calendar,
  ChevronRight,
  Construction,
  MapPin,
  Plus,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import { SortOrderSelect } from "@/components/shared/sort-order-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePersistentChoice } from "@/hooks/use-persistent-choice";
import { control, surface, typography } from "@/lib/design-system";
import { getExpirationFilterLabel } from "@/lib/filter-labels";
import {
  DEFAULT_SORT_ORDER,
  getSortOrderLabel,
  isSortOrder,
  sortByDate,
} from "@/lib/list-order";
import {
  getScaffoldStatusLabel,
  SCAFFOLD_STATUS_FILTER_OPTIONS,
} from "@/lib/scaffold-status";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";
import { getScaffoldTypeLabel } from "@/lib/scaffold-types";
import {
  scaffoldStatusTone,
  SEMANTIC_TONE_CLASSES,
} from "@/lib/semantic-tones";

export type ScaffoldRow = {
  id: string;
  code: string;
  type: string;
  status: string;
  location: string;
  area: string;
  height: number;
  responsible: string;
  validity_date: string | null;
  /** Data da última inspeção ou, se nunca inspecionado, do cadastro. */
  last_activity_at?: string | null;
  _count: { inspections: number };
};

export function AndaimesClient({
  initialData,
  canCreateScaffold,
}: {
  initialData: ScaffoldRow[];
  canCreateScaffold: boolean;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expirationFilter, setExpirationFilter] = useState("all");
  const [sortOrder, setSortOrder] = usePersistentChoice(
    "andaimes:ordem",
    DEFAULT_SORT_ORDER,
    isSortOrder,
  );
  const {
    data: scaffolds,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineEntityCache({
    storeName: "scaffolds",
    initialData,
  });

  const today = new Date();
  const matching = scaffolds.filter((s) => {
    const matchSearch =
      !search ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.location.toLowerCase().includes(search.toLowerCase()) ||
      s.area.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    const daysToExpire = s.validity_date
      ? differenceInCalendarDays(parseISO(s.validity_date), today)
      : null;
    const matchExpiration =
      expirationFilter === "all" ||
      (expirationFilter === "expiring_soon" &&
        daysToExpire !== null &&
        daysToExpire > 0 &&
        daysToExpire <= 7) ||
      (expirationFilter === "expiring_today" && daysToExpire === 0);
    return matchSearch && matchStatus && matchExpiration;
  });
  const filtered = sortByDate(matching, (s) => s.last_activity_at, sortOrder);
  const statusSummary =
    statusFilter === "all"
      ? "Todos status"
      : getScaffoldStatusLabel(statusFilter);
  const expirationSummary =
    expirationFilter === "all"
      ? "Todos vencimentos"
      : getExpirationFilterLabel(expirationFilter);

  return (
    <div className={surface.pageStack}>
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <Construction className="size-4" />
            AndCheck • Andaimes
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Registro de Andaimes
          </h1>
          <p
            className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}
          >
            {scaffolds.length} unidades cadastradas
          </p>
        </div>
        {canCreateScaffold && (
          <Button asChild size="sm" className="shrink-0">
            <Link href="/andaimes/novo">
              <Plus className="w-3.5 h-3.5" />
              Cadastrar Andaime
            </Link>
          </Button>
        )}
      </div>

      <OfflineDataNotice
        active={isOfflineFallback}
        label="andaimes"
        lastCachedAt={lastCachedAt}
      />

      <MobileFilterPanel
        description="Busque e refine a lista de andaimes."
        summary={`${filtered.length}/${scaffolds.length} · ${statusSummary} · ${expirationSummary} · ${getSortOrderLabel(sortOrder)}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${scaffolds.length}`}
          contentClassName="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_180px_190px]"
        >
          <FilterField label="Busca">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por TAG, localização ou área..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={control.inputSmWithIcon}
            />
          </div>
          </FilterField>
          <FilterField label="Status">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className={`w-full ${control.selectSm}`}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Status</SelectItem>
              {SCAFFOLD_STATUS_FILTER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Vencimento">
          <Select value={expirationFilter} onValueChange={setExpirationFilter}>
            <SelectTrigger className={`w-full ${control.selectSm}`}>
              <SelectValue placeholder="Vencimento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Vencimentos</SelectItem>
              <SelectItem value="expiring_soon">
                Prestes a vencer (7 dias)
              </SelectItem>
              <SelectItem value="expiring_today">
                {getExpirationFilterLabel("expiring_today")}
              </SelectItem>
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Ordem">
            <SortOrderSelect value={sortOrder} onChange={setSortOrder} />
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      {filtered.length !== scaffolds.length && (
        <p className={`${typography.panelSubtitle} text-muted-foreground`}>
          {filtered.length} resultado(s) filtrado(s)
        </p>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={Construction}
          title="Nenhum andaime encontrado"
          description="Cadastre o primeiro ativo para iniciar o controle operacional do ciclo de vida."
          action={
            canCreateScaffold ? (
              <Button asChild size="sm">
                <Link href="/andaimes/novo">
                  <Plus className="w-3.5 h-3.5" />
                  Cadastrar
                </Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="andcheck-long-list grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((scaffold) => {
              const tone =
                SEMANTIC_TONE_CLASSES[scaffoldStatusTone(scaffold.status)];
              return (
                <Link
                  key={scaffold.id}
                  href={"/andaimes/" + scaffold.id}
                  className={`group andcheck-icon-nudge flex min-h-40 flex-col p-3 ring-1 ${surface.rowPrimaryInteractive} ${surface.liftCard} ${tone.border}`}
                >
                  <div className={surface.kpiCardHeader}>
                    <div className="min-w-0">
                      <p className={`${typography.code} text-foreground`}>
                        {scaffold.code}
                      </p>
                      <p
                        className={`mt-1 truncate text-muted-foreground ${typography.sectionDescription}`}
                      >
                        {getScaffoldTypeLabel(scaffold.type)}
                        {scaffold.height ? ` · ${scaffold.height}m` : ""}
                      </p>
                    </div>
                    <StatusBadge status={scaffold.status} />
                  </div>

                  <div className="grid flex-1 gap-2">
                    <CardMeta
                      icon={MapPin}
                      label="Localização"
                      value={scaffold.location || "Sem localização"}
                    />
                    <>
                      <CardMeta
                        icon={Construction}
                        label="Área"
                        value={scaffold.area || "Sem área"}
                      />
                      <CardMeta
                        icon={Calendar}
                        label="Validade"
                        value={
                          scaffold.validity_date
                            ? format(
                                parseISO(scaffold.validity_date),
                                "dd/MM/yyyy",
                              )
                            : "—"
                        }
                      />
                    </>
                  </div>

                  <div className={`mt-3 flex items-center justify-between ${surface.topDivider}`}>
                    <span
                      className={`${typography.action} text-muted-foreground`}
                    >
                      {scaffold._count.inspections}{" "}
                      {scaffold._count.inspections === 1
                        ? "inspeção"
                        : "inspeções"}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground/30 transition-colors group-hover:text-foreground" />
                  </div>
                </Link>
              );
            })}
          </div>
          <p className={`${typography.panelSubtitle} text-muted-foreground/40`}>
            {filtered.length} registro(s) · Documento Controlado · AndCheck
          </p>
        </div>
      )}
    </div>
  );
}

function CardMeta({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/40" />
      <div className="min-w-0">
        <p className={`${typography.panelSubtitle} text-muted-foreground/50`}>
          {label}
        </p>
        <p className={`truncate text-muted-foreground ${typography.bodyMuted}`}>
          {value}
        </p>
      </div>
    </div>
  );
}
