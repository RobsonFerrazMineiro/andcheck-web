"use client";

import { format, parseISO } from "date-fns";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronRight,
  FileText,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { ShowMoreButton } from "@/components/shared/show-more-button";
import { usePagedList } from "@/hooks/use-paged-list";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import {
  ActiveFilterChips,
  MultiSelectFilter,
  type ActiveFilterChip,
} from "@/components/shared/multi-select-filter";
import { SortOrderSelect } from "@/components/shared/sort-order-select";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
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
import {
  matchesSelection,
  summarizeSelection,
  toggleSelection,
} from "@/lib/filter-selection";
import {
  DEFAULT_SORT_ORDER,
  getSortOrderLabel,
  isSortOrder,
  sortByDate,
} from "@/lib/list-order";
import { useOfflineSnapshotCache } from "@/lib/offline/use-offline-snapshot-cache";

export type ArchiveScaffoldRow = {
  id: string;
  code: string;
  tag: string;
  area: string;
  companyName: string;
  workspaceName: string;
  dismantledAt: string | null;
  documentsCount: number;
  nonConformitiesCount: number;
};

function formatDate(value: string | null) {
  return value ? format(parseISO(value), "dd/MM/yyyy") : "-";
}

function Kpi({
  icon: Icon,
  label,
  value,
  className,
  iconClass = "text-muted-foreground",
  valueClass = "text-foreground",
}: {
  icon: typeof Archive;
  label: string;
  value: number;
  className: string;
  iconClass?: string;
  valueClass?: string;
}) {
  return (
    <div
      className={`${surface.kpiCard} ${className}`}
    >
      <div className={surface.kpiCardHeader}>
        <p
          className={`${typography.sectionLabel} text-muted-foreground leading-tight`}
        >
          {label}
        </p>
        <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
      </div>
      <p className={`${typography.kpiValue} leading-none ${valueClass}`}>
        {value}
      </p>
    </div>
  );
}

function CountBadge({
  icon: Icon,
  value,
  label,
  className,
}: {
  icon: typeof FileText;
  value: number;
  label: string;
  className: string;
}) {
  return (
    <Badge
      variant="outline"
      className={`inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 ${typography.badge} ${className}`}
    >
      <Icon className="size-2.5" />
      {value} {label}
    </Badge>
  );
}

export function AcervoClient({
  initialData,
}: {
  initialData: ArchiveScaffoldRow[];
}) {
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState<string[]>([]);
  const [workspaceFilter, setWorkspaceFilter] = useState<string[]>([]);
  const [areaFilter, setAreaFilter] = useState<string[]>([]);
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [hasNcFilter, setHasNcFilter] = useState("all");
  const [hasDocsFilter, setHasDocsFilter] = useState("all");
  const [sortOrder, setSortOrder] = usePersistentChoice(
    "acervo:ordem",
    DEFAULT_SORT_ORDER,
    isSortOrder,
  );
  const {
    data: archiveRows,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineSnapshotCache({
    cacheKey: "archiveScaffolds:snapshot",
    initialData,
  });

  const companies = useMemo(
    () =>
      Array.from(new Set(archiveRows.map((row) => row.companyName)))
        .filter(Boolean)
        .sort(),
    [archiveRows],
  );
  const workspaces = useMemo(
    () =>
      Array.from(new Set(archiveRows.map((row) => row.workspaceName)))
        .filter(Boolean)
        .sort(),
    [archiveRows],
  );
  const areas = useMemo(
    () =>
      Array.from(new Set(archiveRows.map((row) => row.area)))
        .filter(Boolean)
        .sort(),
    [archiveRows],
  );

  const matching = archiveRows.filter((row) => {
    const text = [
      row.code,
      row.tag,
      row.area,
      row.companyName,
      row.workspaceName,
    ]
      .join(" ")
      .toLowerCase();
    const dismantledDate = row.dismantledAt
      ? row.dismantledAt.slice(0, 10)
      : "";

    return (
      (!search || text.includes(search.toLowerCase())) &&
      matchesSelection(companyFilter, row.companyName) &&
      matchesSelection(workspaceFilter, row.workspaceName) &&
      matchesSelection(areaFilter, row.area) &&
      (!periodStart || (dismantledDate && dismantledDate >= periodStart)) &&
      (!periodEnd || (dismantledDate && dismantledDate <= periodEnd)) &&
      (hasNcFilter === "all" ||
        (hasNcFilter === "yes"
          ? row.nonConformitiesCount > 0
          : row.nonConformitiesCount === 0)) &&
      (hasDocsFilter === "all" ||
        (hasDocsFilter === "yes"
          ? row.documentsCount > 0
          : row.documentsCount === 0))
    );
  });
  const filtered = sortByDate(matching, (row) => row.dismantledAt, sortOrder);
  const paged = usePagedList(
    filtered,
    JSON.stringify([search, companyFilter, workspaceFilter, areaFilter, periodStart, periodEnd, hasNcFilter, hasDocsFilter, sortOrder]),
  );
  const toOptions = (values: string[]) =>
    values.map((value) => ({ value, label: value }));
  const companyOptions = toOptions(companies);
  const workspaceOptions = toOptions(workspaces);
  const areaOptions = toOptions(areas);
  const formatFilterDate = (value: string) =>
    value ? format(parseISO(value), "dd/MM/yyyy") : value;
  const activeChips: ActiveFilterChip[] = [
    ...(search
      ? [{ key: "search", label: `Busca: ${search}`, onRemove: () => setSearch("") }]
      : []),
    ...companyFilter.map((value) => ({
      key: `company:${value}`,
      label: `Empresa: ${value}`,
      onRemove: () => setCompanyFilter(toggleSelection(companyFilter, value)),
    })),
    ...workspaceFilter.map((value) => ({
      key: `workspace:${value}`,
      label: `Workspace: ${value}`,
      onRemove: () =>
        setWorkspaceFilter(toggleSelection(workspaceFilter, value)),
    })),
    ...areaFilter.map((value) => ({
      key: `area:${value}`,
      label: `Área: ${value}`,
      onRemove: () => setAreaFilter(toggleSelection(areaFilter, value)),
    })),
    ...(periodStart
      ? [{ key: "start", label: `Desde ${formatFilterDate(periodStart)}`, onRemove: () => setPeriodStart("") }]
      : []),
    ...(periodEnd
      ? [{ key: "end", label: `Até ${formatFilterDate(periodEnd)}`, onRemove: () => setPeriodEnd("") }]
      : []),
    ...(hasNcFilter !== "all"
      ? [{ key: "nc", label: hasNcFilter === "yes" ? "Com NC" : "Sem NC", onRemove: () => setHasNcFilter("all") }]
      : []),
    ...(hasDocsFilter !== "all"
      ? [{ key: "docs", label: hasDocsFilter === "yes" ? "Com documentos" : "Sem documentos", onRemove: () => setHasDocsFilter("all") }]
      : []),
  ];
  function clearAllFilters() {
    setSearch("");
    setCompanyFilter([]);
    setWorkspaceFilter([]);
    setAreaFilter([]);
    setPeriodStart("");
    setPeriodEnd("");
    setHasNcFilter("all");
    setHasDocsFilter("all");
  }

  const total = archiveRows.length;
  const withNc = archiveRows.filter(
    (row) => row.nonConformitiesCount > 0,
  ).length;
  const withDocuments = archiveRows.filter(
    (row) => row.documentsCount > 0,
  ).length;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <Archive className="size-4" />
            AndCheck • Acervo de Andaimes
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Acervo de Andaimes
          </h1>
          <p
            className={`mt-0.5 text-muted-foreground ${typography.sectionDescription}`}
          >
            Consulta historica de andaimes desmontados.
          </p>
        </div>
      </div>

      <OfflineDataNotice
        active={isOfflineFallback}
        label="acervo de andaimes"
        lastCachedAt={lastCachedAt}
      />

      <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi
          icon={Archive}
          label="Total de Andaimes"
          value={total}
          className="border-border border-l-muted-foreground"
          iconClass="text-muted-foreground"
          valueClass="text-foreground"
        />
        <Kpi
          icon={CheckCircle2}
          label="Desmontados"
          value={total}
          className="border-green-200 border-l-green-500 bg-green-50/40"
          iconClass="text-green-600"
          valueClass="text-green-700"
        />
        <Kpi
          icon={AlertTriangle}
          label="Com Tratativas"
          value={withNc}
          className="border-destructive/30 border-l-destructive bg-destructive/5"
          iconClass="text-destructive"
          valueClass="text-destructive"
        />
        <Kpi
          icon={FileText}
          label="Com Documentação"
          value={withDocuments}
          className={`border-border border-l-muted-foreground ${surface.mutedFillStrong}`}
          iconClass="text-muted-foreground"
          valueClass="text-foreground"
        />
      </div>

      <MobileFilterPanel
        description="Busque e refine o acervo operacional."
        summary={`${filtered.length}/${archiveRows.length} · ${summarizeSelection(companyFilter, companyOptions, "Todas empresas")} · ${summarizeSelection(workspaceFilter, workspaceOptions, "Todos workspaces")} · ${getSortOrderLabel(sortOrder)}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${archiveRows.length}`}
          contentClassName="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5"
        >
          <FilterField label="Busca" className="md:col-span-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por TAG, área, empresa ou workspace..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={control.inputSmWithIcon}
            />
          </div>
          </FilterField>
          <FilterField label="Empresa">
            <MultiSelectFilter
              label="Empresa"
              options={companyOptions}
              selected={companyFilter}
              onChange={setCompanyFilter}
              emptyLabel="Todas empresas"
            />
          </FilterField>
          <FilterField label="Workspace">
            <MultiSelectFilter
              label="Workspace"
              options={workspaceOptions}
              selected={workspaceFilter}
              onChange={setWorkspaceFilter}
              emptyLabel="Todos workspaces"
            />
          </FilterField>
          <FilterField label="Área">
            <MultiSelectFilter
              label="Área"
              options={areaOptions}
              selected={areaFilter}
              onChange={setAreaFilter}
              emptyLabel="Todas áreas"
            />
          </FilterField>
          <FilterField label="Início">
          <Input
            type="date"
            aria-label="Período inicial"
            value={periodStart}
            onChange={(event) => setPeriodStart(event.target.value)}
            className={`w-full ${control.inputSm}`}
          />
          </FilterField>
          <FilterField label="Fim">
          <Input
            type="date"
            aria-label="Período final"
            value={periodEnd}
            onChange={(event) => setPeriodEnd(event.target.value)}
            className={`w-full ${control.inputSm}`}
          />
          </FilterField>
          <FilterField label="NCs">
          <Select value={hasNcFilter} onValueChange={setHasNcFilter}>
            <SelectTrigger className={`w-full ${control.selectSm}`}>
              <SelectValue placeholder="Possui NC" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">NCs: todos</SelectItem>
              <SelectItem value="yes">Com NC</SelectItem>
              <SelectItem value="no">Sem NC</SelectItem>
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Documentos">
          <Select value={hasDocsFilter} onValueChange={setHasDocsFilter}>
            <SelectTrigger className={`w-full ${control.selectSm}`}>
              <SelectValue placeholder="Possui documentos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Documentos: todos</SelectItem>
              <SelectItem value="yes">Com documentos</SelectItem>
              <SelectItem value="no">Sem documentos</SelectItem>
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Ordem (desmontagem)">
            <SortOrderSelect value={sortOrder} onChange={setSortOrder} />
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      <ActiveFilterChips chips={activeChips} onClearAll={clearAllFilters} />

      <div className={`min-w-0 ${surface.panel}`}>
        <div
          className={`hidden grid-cols-[minmax(140px,1.1fr)_minmax(80px,0.7fr)_minmax(120px,1fr)_minmax(170px,1.2fr)_minmax(125px,0.9fr)_minmax(105px,0.8fr)_minmax(72px,0.55fr)_minmax(64px,0.5fr)_24px] gap-4 xl:grid ${surface.tableHeader}`}
        >
          {[
            "TAG",
            "Área",
            "Empresa",
            "Workspace",
            "Status",
            "Desmontagem",
            "Docs",
            "NCs",
            "",
          ].map((header, index) => (
            <p
              key={header || `actions-${index}`}
              className={surface.tableHeaderCellMuted}
            >
              {header}
            </p>
          ))}
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Archive}
            title="Nenhum andaime desmontado encontrado"
            description="Os andaimes desmontados serao armazenados automaticamente neste acervo para consulta historica."
            className={surface.panelEmptyState}
            action={
              <Button asChild variant="outline" className="rounded-md">
                <Link href="/andaimes">Voltar para Andaimes</Link>
              </Button>
            }
          />
        ) : (
          <div className={surface.listDivider}>
            {paged.visible.map((row, index) => (
              <Link
                key={row.id}
                href={`/acervo/${encodeURIComponent(row.code)}`}
                className={`group andcheck-motion andcheck-icon-nudge flex items-center px-4 py-3 xl:grid xl:grid-cols-[minmax(140px,1.1fr)_minmax(80px,0.7fr)_minmax(120px,1fr)_minmax(170px,1.2fr)_minmax(125px,0.9fr)_minmax(105px,0.8fr)_minmax(72px,0.55fr)_minmax(64px,0.5fr)_24px] xl:gap-4 ${surface.rowPrimaryInteractive} ${
                  index % 2 ? surface.rowStripedOdd : surface.rowStripedEven
                }`}
              >
                <div className="flex flex-1 items-center gap-3 xl:contents">
                  <div className="flex size-7 shrink-0 items-center justify-center bg-primary/8 xl:hidden">
                    <Archive className="size-3.5 text-primary/40" />
                  </div>
                  <div className="min-w-0 flex-1 xl:contents">
                    <p className={`text-foreground ${typography.code}`}>
                      {row.code}
                    </p>
                    <p
                      className={`${typography.sectionDescription} text-muted-foreground`}
                    >
                      {row.area || "-"}
                    </p>
                    <p
                      className={`hidden truncate text-muted-foreground xl:block ${typography.sectionDescription}`}
                    >
                      {row.companyName || "-"}
                    </p>
                    <p
                      className={`hidden truncate text-muted-foreground xl:block ${typography.sectionDescription}`}
                    >
                      {row.workspaceName || "-"}
                    </p>
                    <div className="hidden xl:flex xl:items-center">
                      <StatusBadge status="desmontado" />
                    </div>
                    <p
                      className={`hidden text-muted-foreground xl:block ${typography.code}`}
                    >
                      {formatDate(row.dismantledAt)}
                    </p>
                    <div className="hidden xl:flex xl:items-center">
                      <CountBadge
                        icon={FileText}
                        value={row.documentsCount}
                        label="DOCS"
                        className="border-border bg-muted text-muted-foreground"
                      />
                    </div>
                    <div className="hidden xl:flex xl:items-center">
                      <CountBadge
                        icon={AlertTriangle}
                        value={row.nonConformitiesCount}
                        label="NC"
                        className="border-amber-300 bg-amber-50 text-amber-800"
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 xl:justify-end">
                    <div className="xl:hidden">
                      <StatusBadge status="desmontado" />
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground/20 group-hover:text-muted-foreground" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
        <ShowMoreButton
          shown={paged.shown}
          total={paged.total}
          hasMore={paged.hasMore}
          onShowMore={paged.showMore}
        />
        <div
          className={`${surface.tableFooter} ${typography.panelSubtitle}`}
        >
          {filtered.length} registro(s) - Acervo de andaimes
        </div>
      </div>
    </div>
  );
}
