"use client";

import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  Calendar,
  ChevronRight,
  ClipboardCheck,
  Plus,
  Search,
  User,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { ShowMoreButton } from "@/components/shared/show-more-button";
import { usePagedList } from "@/hooks/use-paged-list";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import {
  ScaffoldScopeNotice,
  type ScaffoldScope,
} from "@/components/shared/scaffold-scope-notice";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import {
  ActiveFilterChips,
  MultiSelectFilter,
  type ActiveFilterChip,
} from "@/components/shared/multi-select-filter";
import { SortOrderSelect } from "@/components/shared/sort-order-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { getEffectiveInspectionStatus } from "@/lib/scaffold-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePersistentChoice } from "@/hooks/use-persistent-choice";
import { control, surface, typography } from "@/lib/design-system";
import { getExpirationFilterLabel } from "@/lib/filter-labels";
import {
  matchesSelection,
  summarizeSelection,
  toggleSelection,
} from "@/lib/filter-selection";
import {
  getInspectionResultLabel,
  INSPECTION_RESULT_OPTIONS,
} from "@/lib/inspection-results";
import {
  DEFAULT_SORT_ORDER,
  getSortOrderLabel,
  isSortOrder,
  latestInspectionPerScaffold,
  sortByDate,
} from "@/lib/list-order";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";
import {
  inspectionResultTone,
  SEMANTIC_TONE_CLASSES,
} from "@/lib/semantic-tones";

const EXPIRATION_OPTIONS = [
  { value: "overdue", label: getExpirationFilterLabel("overdue") },
  { value: "expiring_today", label: getExpirationFilterLabel("expiring_today") },
  { value: "expiring_soon", label: "Prestes a vencer (7 dias)" },
  { value: "valid", label: "Em dia" },
];

export type InspectionRow = {
  id: string;
  scaffold_id: string;
  scaffold_code: string;
  scaffold_location: string | null;
  date: string;
  inspector_name: string;
  result: string;
  validity_days: number;
  notes: string | null;
};

export function InspecoesClient({
  initialData,
  canCreateInspection,
  scaffoldScope = null,
}: {
  initialData: InspectionRow[];
  canCreateInspection: boolean;
  /** Vindo do "Ver todas" de um andaime: mostra o histórico completo dele. */
  scaffoldScope?: ScaffoldScope | null;
}) {
  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState<string[]>([]);
  const [expirationFilter, setExpirationFilter] = useState<string[]>([]);
  const [inspectorFilter, setInspectorFilter] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = usePersistentChoice(
    "inspecoes:ordem",
    DEFAULT_SORT_ORDER,
    isSortOrder,
  );
  const {
    data: inspections,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineEntityCache({
    storeName: "inspections",
    initialData,
  });

  // Só a liberação vigente (mais recente) de cada andaime aparece na tela;
  // as anteriores continuam no histórico do andaime. O agrupamento vem antes
  // dos filtros: "Reprovado" mostra só andaimes cuja situação ATUAL é reprovada.
  // Exceção: aberto pelo "Ver todas" de um andaime, mostra todas as inspeções
  // daquele andaime (o histórico completo), não só a última.
  const visibleBase = useMemo(
    () =>
      scaffoldScope
        ? inspections.filter((i) => i.scaffold_id === scaffoldScope.id)
        : latestInspectionPerScaffold(inspections),
    [inspections, scaffoldScope],
  );
  const inspectorOptions = useMemo(
    () =>
      Array.from(
        new Set(visibleBase.map((i) => i.inspector_name || "Sem inspetor")),
      )
        .sort((a, b) => a.localeCompare(b, "pt-BR"))
        .map((name) => ({ value: name, label: name })),
    [visibleBase],
  );

  const today = new Date();
  const matching = visibleBase.filter((i) => {
    const matchSearch =
      !search ||
      i.scaffold_code.toLowerCase().includes(search.toLowerCase()) ||
      i.inspector_name.toLowerCase().includes(search.toLowerCase());
    const matchResult = matchesSelection(resultFilter, i.result);
    const matchInspector = matchesSelection(
      inspectorFilter,
      i.inspector_name || "Sem inspetor",
    );
    const expiresAt =
      i.validity_days > 0 ? addDays(parseISO(i.date), i.validity_days) : null;
    const daysToExpire = expiresAt
      ? differenceInCalendarDays(expiresAt, today)
      : null;
    const expirationStatus =
      daysToExpire === null
        ? null
        : daysToExpire < 0
          ? "overdue"
          : daysToExpire === 0
            ? "expiring_today"
            : daysToExpire <= 7
              ? "expiring_soon"
              : "valid";
    const matchExpiration =
      expirationFilter.length === 0 ||
      (expirationStatus !== null && expirationFilter.includes(expirationStatus));
    return matchSearch && matchResult && matchInspector && matchExpiration;
  });
  const filtered = sortByDate(matching, (i) => i.date, sortOrder);
  const paged = usePagedList(
    filtered,
    JSON.stringify([search, resultFilter, expirationFilter, inspectorFilter, sortOrder, scaffoldScope?.id]),
  );
  const resultSummary = summarizeSelection(
    resultFilter,
    INSPECTION_RESULT_OPTIONS,
    "Todos resultados",
  );
  const expirationSummary = summarizeSelection(
    expirationFilter,
    EXPIRATION_OPTIONS,
    "Todos vencimentos",
  );
  const activeChips: ActiveFilterChip[] = [
    ...(search
      ? [{ key: "search", label: `Busca: ${search}`, onRemove: () => setSearch("") }]
      : []),
    ...resultFilter.map((value) => ({
      key: `result:${value}`,
      label: getInspectionResultLabel(value),
      onRemove: () => setResultFilter(toggleSelection(resultFilter, value)),
    })),
    ...expirationFilter.map((value) => ({
      key: `expiration:${value}`,
      label:
        EXPIRATION_OPTIONS.find((option) => option.value === value)?.label ??
        value,
      onRemove: () =>
        setExpirationFilter(toggleSelection(expirationFilter, value)),
    })),
    ...inspectorFilter.map((value) => ({
      key: `inspector:${value}`,
      label: `Inspetor: ${value}`,
      onRemove: () => setInspectorFilter(toggleSelection(inspectorFilter, value)),
    })),
  ];
  function clearAllFilters() {
    setSearch("");
    setResultFilter([]);
    setExpirationFilter([]);
    setInspectorFilter([]);
  }

  return (
    <div className={surface.pageStack}>
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <ClipboardCheck className="size-4" />
            AndCheck • Inspeções
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Histórico de Inspeções
          </h1>
          <p
            className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}
          >
            {scaffoldScope ? (
              <>
                {visibleBase.length}{" "}
                {visibleBase.length === 1 ? "inspeção" : "inspeções"} do andaime{" "}
                {scaffoldScope.code} · histórico completo
              </>
            ) : (
              <>
                {visibleBase.length}{" "}
                {visibleBase.length === 1 ? "andaime inspecionado" : "andaimes inspecionados"}{" "}
                · última liberação de cada um ({inspections.length} inspeções no
                histórico)
              </>
            )}
          </p>
        </div>
        {canCreateInspection && (
          <Button asChild size="sm" className="shrink-0">
            <Link href="/inspecoes/nova">
              <Plus className="w-3.5 h-3.5" />
              Nova Inspeção
            </Link>
          </Button>
        )}
      </div>

      <OfflineDataNotice
        active={isOfflineFallback}
        label="inspeções"
        lastCachedAt={lastCachedAt}
      />

      {scaffoldScope && (
        <ScaffoldScopeNotice
          scope={scaffoldScope}
          description="Mostrando todas as inspeções do andaime"
          clearHref="/inspecoes"
        />
      )}

      <MobileFilterPanel
        description="Busque e refine o histórico de inspeções."
        summary={`${filtered.length}/${visibleBase.length} · ${resultSummary} · ${expirationSummary} · ${getSortOrderLabel(sortOrder)}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${visibleBase.length}`}
          contentClassName="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_190px_190px_190px_190px]"
        >
          <FilterField label="Busca">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por andaime (TAG) ou inspetor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={control.inputSmWithIcon}
            />
          </div>
          </FilterField>
          <FilterField label="Resultado">
            <MultiSelectFilter
              label="Resultado"
              options={INSPECTION_RESULT_OPTIONS}
              selected={resultFilter}
              onChange={setResultFilter}
              emptyLabel="Todos os resultados"
            />
          </FilterField>
          <FilterField label="Vencimento">
            <MultiSelectFilter
              label="Vencimento"
              options={EXPIRATION_OPTIONS}
              selected={expirationFilter}
              onChange={setExpirationFilter}
              emptyLabel="Todos os vencimentos"
            />
          </FilterField>
          <FilterField label="Inspetor">
            <MultiSelectFilter
              label="Inspetor"
              options={inspectorOptions}
              selected={inspectorFilter}
              onChange={setInspectorFilter}
              emptyLabel="Todos os inspetores"
            />
          </FilterField>
          <FilterField label="Ordem">
            <SortOrderSelect value={sortOrder} onChange={setSortOrder} />
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      <ActiveFilterChips chips={activeChips} onClearAll={clearAllFilters} />

      {filtered.length !== visibleBase.length && (
        <p className={`${typography.panelSubtitle} text-muted-foreground`}>
          {filtered.length} resultado(s) filtrado(s)
        </p>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhuma inspeção encontrada"
          description="Registre a primeira vistoria para iniciar o histórico técnico do andaime."
          action={
            canCreateInspection ? (
              <Button asChild size="sm">
                <Link href="/inspecoes/nova">
                  <Plus className="w-3.5 h-3.5" />
                  Nova Inspeção
                </Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="andcheck-long-list grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {paged.visible.map((insp) => {
              const displayStatus = getEffectiveInspectionStatus(
                insp.result,
                insp.date,
                insp.validity_days,
              );
              const tone =
                SEMANTIC_TONE_CLASSES[
                  displayStatus === "vencido"
                    ? "critical"
                    : inspectionResultTone(insp.result)
                ];
              return (
                <Link
                  key={insp.id}
                  href={"/inspecoes/" + insp.id}
                  className={`group andcheck-icon-nudge flex min-h-40 flex-col p-3 ring-1 ${surface.rowPrimaryInteractive} ${surface.liftCard} ${tone.border}`}
                >
                  <div className={surface.kpiCardHeader}>
                    <div className="min-w-0">
                      <p className={`${typography.code} text-foreground`}>
                        {insp.scaffold_code}
                      </p>
                      <p
                        className={`mt-1 truncate text-muted-foreground ${typography.sectionDescription}`}
                      >
                        {insp.scaffold_location || "Sem localização"}
                      </p>
                    </div>
                    <StatusBadge status={displayStatus} />
                  </div>

                  <div className="grid flex-1 gap-2">
                    <InspectionMeta
                      icon={User}
                      label="Inspetor"
                      value={insp.inspector_name || "Sem inspetor"}
                    />
                    <>
                      <InspectionMeta
                        icon={Calendar}
                        label="Data"
                        value={format(parseISO(insp.date), "dd/MM/yyyy")}
                      />
                      <InspectionMeta
                        icon={Calendar}
                        label="Validade"
                        value={
                          insp.validity_days > 0
                            ? format(
                                addDays(
                                  parseISO(insp.date),
                                  insp.validity_days,
                                ),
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
                      {insp.notes ? "Com observação" : "Sem observação"}
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground/30 transition-colors group-hover:text-foreground" />
                  </div>
                </Link>
              );
            })}
          </div>
          <ShowMoreButton
            shown={paged.shown}
            total={paged.total}
            hasMore={paged.hasMore}
            onShowMore={paged.showMore}
          />
          <p className={`${typography.panelSubtitle} text-muted-foreground/40`}>
            {filtered.length} registro(s) · Documento Controlado · AndCheck
          </p>
        </div>
      )}
    </div>
  );
}

function InspectionMeta({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof User;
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
