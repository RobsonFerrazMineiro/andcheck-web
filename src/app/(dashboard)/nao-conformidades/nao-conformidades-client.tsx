"use client";

import { differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  ClipboardList,
  Clock,
  Search,
  User,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import {
  NON_CONFORMITY_CLASSIFICATION_LABELS,
  NON_CONFORMITY_STATUS_LABELS,
  NonConformityBadge,
} from "@/components/shared/non-conformity-badge";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import {
  ScaffoldScopeNotice,
  type ScaffoldScope,
} from "@/components/shared/scaffold-scope-notice";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import { SortOrderSelect } from "@/components/shared/sort-order-select";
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
import { humanizeCode } from "@/lib/human-readable";
import {
  DEFAULT_SORT_ORDER,
  getSortOrderLabel,
  isSortOrder,
  sortByDate,
} from "@/lib/list-order";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";

export type NonConformityRow = {
  id: string;
  code: string;
  title: string;
  description: string;
  classification: string;
  status: string;
  companyId: string | null;
  dueDate: string | null;
  closedAt: string | null;
  createdAt: string;
  scaffold: {
    id: string;
    code: string;
    area: string;
    location: string;
    company: string | null;
  };
  originInspection: {
    id: string;
    date: string;
    result: string;
    inspector_name: string;
  };
  responsibleUser: {
    id: string;
    name: string;
    company: string | null;
  } | null;
  _count: {
    checklistItems: number;
    evidences: number;
    history: number;
  };
};

const CLASSIFICATION_LABELS = NON_CONFORMITY_CLASSIFICATION_LABELS;
const STATUS_LABELS = NON_CONFORMITY_STATUS_LABELS;

function isOverdue(nc: NonConformityRow) {
  if (!nc.dueDate || ["CLOSED", "CANCELLED"].includes(nc.status)) return false;
  return differenceInCalendarDays(parseISO(nc.dueDate), new Date()) < 0;
}


export function NaoConformidadesClient({
  initialData,
  scaffoldScope = null,
}: {
  initialData: NonConformityRow[];
  /** Vindo do "Ver todas" de um andaime: mostra só as NCs dele. */
  scaffoldScope?: ScaffoldScope | null;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [sortOrder, setSortOrder] = usePersistentChoice(
    "nao-conformidades:ordem",
    DEFAULT_SORT_ORDER,
    isSortOrder,
  );
  const [classificationFilter, setClassificationFilter] = useState("all");
  const [responsibleFilter, setResponsibleFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState("all");
  const {
    data: allNonConformities,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineEntityCache({
    storeName: "nonConformities",
    initialData,
  });
  const nonConformities = useMemo(
    () =>
      scaffoldScope
        ? allNonConformities.filter((nc) => nc.scaffold.id === scaffoldScope.id)
        : allNonConformities,
    [allNonConformities, scaffoldScope],
  );

  const companies = useMemo(
    () =>
      Array.from(
        new Set(
          nonConformities
            .map((nc) => nc.companyId ?? nc.scaffold.company)
            .filter((company): company is string => Boolean(company)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [nonConformities],
  );

  const responsibles = useMemo(
    () =>
      Array.from(
        new Set(
          nonConformities
            .map((nc) => nc.responsibleUser?.name)
            .filter((name): name is string => Boolean(name)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [nonConformities],
  );

  const matching = nonConformities.filter((nc) => {
    const company = nc.companyId ?? nc.scaffold.company ?? "-";
    const responsible = nc.responsibleUser?.name ?? "-";
    const text = [
      nc.code,
      nc.title,
      nc.description,
      nc.scaffold.code,
      nc.scaffold.area,
      nc.scaffold.location,
      company,
      responsible,
    ]
      .join(" ")
      .toLowerCase();

    const dueDate = nc.dueDate ? parseISO(nc.dueDate) : null;
    const daysUntilDue = dueDate
      ? differenceInCalendarDays(dueDate, new Date())
      : null;
    const overdue = isOverdue(nc);
    const openDeadline = !["CLOSED", "CANCELLED"].includes(nc.status);
    const dueSoon =
      openDeadline &&
      daysUntilDue !== null &&
      daysUntilDue > 0 &&
      daysUntilDue <= 7;
    const dueToday = openDeadline && daysUntilDue === 0;

    const matchSearch = !search || text.includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || nc.status === statusFilter;
    const matchCompany = companyFilter === "all" || company === companyFilter;
    const matchClassification =
      classificationFilter === "all" ||
      nc.classification === classificationFilter;
    const matchResponsible =
      responsibleFilter === "all" || responsible === responsibleFilter;
    const matchDue =
      dueFilter === "all" ||
      (dueFilter === "overdue" && overdue) ||
      (dueFilter === "expiring_soon" && dueSoon) ||
      (dueFilter === "expiring_today" && dueToday);

    return (
      matchSearch &&
      matchStatus &&
      matchCompany &&
      matchClassification &&
      matchResponsible &&
      matchDue
    );
  });
  const filtered = sortByDate(matching, (nc) => nc.createdAt, sortOrder);

  const abertas = nonConformities.filter((nc) => nc.status === "OPEN").length;
  const emTratamento = nonConformities.filter((nc) =>
    ["ASSIGNED", "IN_PROGRESS", "REJECTED"].includes(nc.status),
  ).length;
  const criticas = nonConformities.filter(
    (nc) => nc.classification === "CRITICAL",
  ).length;
  const vencidas = nonConformities.filter(isOverdue).length;
  const statusSummary =
    statusFilter === "all"
      ? "Todos status"
      : (STATUS_LABELS[statusFilter] ?? humanizeCode(statusFilter));
  const classificationSummary =
    classificationFilter === "all"
      ? "Todas classes"
      : (CLASSIFICATION_LABELS[classificationFilter] ??
        humanizeCode(classificationFilter));
  const dueSummary =
    dueFilter === "all" ? "Todos prazos" : getExpirationFilterLabel(dueFilter);

  return (
    <div className={surface.pageStack}>
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <ClipboardList className="size-4" />
            AndCheck • Não Conformidades
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Não Conformidades
          </h1>
          <p
            className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}
          >
            {nonConformities.length} registro(s) de NC no sistema
          </p>
        </div>
      </div>

      <OfflineDataNotice
        active={isOfflineFallback}
        label="não conformidades"
        lastCachedAt={lastCachedAt}
      />

      {scaffoldScope && (
        <ScaffoldScopeNotice
          scope={scaffoldScope}
          description="Mostrando só as não conformidades do andaime"
          clearHref="/nao-conformidades"
        />
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            {
              label: "NCs Abertas",
              value: abertas,
              icon: ClipboardList,
              iconClass: "text-blue-600",
              border: "border-l-4 border-l-blue-600",
              valueClass: "text-blue-700",
            },
            {
              label: "Em Tratamento",
              value: emTratamento,
              icon: Clock,
              iconClass: "text-amber-500",
              border: "border-l-4 border-l-amber-500",
              valueClass: "text-amber-700",
            },
            {
              label: "Críticas",
              value: criticas,
              icon: AlertTriangle,
              iconClass: "text-red-600",
              border: "border-l-4 border-l-red-600",
              valueClass: "text-red-700",
            },
            {
              label: "Vencidas",
              value: vencidas,
              icon: Calendar,
              iconClass: "text-muted-foreground",
              border: "border-l-4 border-l-muted-foreground",
              valueClass: "text-foreground",
            },
          ] as Array<{
            label: string;
            value: number;
            icon: React.ElementType;
            iconClass: string;
            border: string;
            valueClass: string;
          }>
        ).map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`${surface.kpiCard} ${card.border}`}
            >
              <div className={surface.kpiCardHeader}>
                <p
                  className={`${typography.sectionLabel} leading-tight text-muted-foreground`}
                >
                  {card.label}
                </p>
                <Icon className={"h-4 w-4 shrink-0 " + card.iconClass} />
              </div>
              <p
                className={`${typography.kpiValue} leading-none ${card.valueClass}`}
              >
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <MobileFilterPanel
        description="Busque e refine a lista de não conformidades."
        summary={`${filtered.length}/${nonConformities.length} · ${statusSummary} · ${classificationSummary} · ${dueSummary} · ${getSortOrderLabel(sortOrder)}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${nonConformities.length}`}
          contentClassName="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-[1.4fr_160px_160px_160px_160px_140px_180px]"
        >
          <FilterField label="Busca">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por código, andaime, empresa ou responsável..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={control.inputSmWithIcon}
            />
          </div>
          </FilterField>
          <FilterField label="Status">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className={control.selectSm}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Empresa">
          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className={control.selectSm}>
              <SelectValue placeholder="Empresa" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas empresas</SelectItem>
              {companies.map((company) => (
                <SelectItem key={company} value={company}>
                  {company}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Classificação">
          <Select
            value={classificationFilter}
            onValueChange={setClassificationFilter}
          >
            <SelectTrigger className={control.selectSm}>
              <SelectValue placeholder="Classificação" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas classes</SelectItem>
              {Object.entries(CLASSIFICATION_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Responsável">
          <Select value={responsibleFilter} onValueChange={setResponsibleFilter}>
            <SelectTrigger className={control.selectSm}>
              <SelectValue placeholder="Responsável" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos responsaveis</SelectItem>
              {responsibles.map((responsible) => (
                <SelectItem key={responsible} value={responsible}>
                  {responsible}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Prazo">
          <Select value={dueFilter} onValueChange={setDueFilter}>
            <SelectTrigger className={control.selectSm}>
              <SelectValue placeholder="Vencimento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos prazos</SelectItem>
              <SelectItem value="overdue">
                {getExpirationFilterLabel("overdue")}
              </SelectItem>
              <SelectItem value="expiring_soon">
                Prestes a vencer (7 dias)
              </SelectItem>
              <SelectItem value="expiring_today">
                {getExpirationFilterLabel("expiring_today")}
              </SelectItem>
            </SelectContent>
          </Select>
          </FilterField>
          <FilterField label="Ordem (abertura)">
            <SortOrderSelect value={sortOrder} onChange={setSortOrder} />
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      {filtered.length !== nonConformities.length && (
        <p className={`${typography.panelSubtitle} text-muted-foreground`}>
          {filtered.length} resultado(s) filtrado(s)
        </p>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nenhuma não conformidade encontrada"
          description="As NCs geradas por inspeções reprovadas aparecerão nesta listagem para acompanhamento."
        />
      ) : (
        <div className={surface.panel}>
          <div
            className={`hidden grid-cols-12 gap-4 xl:grid ${surface.tableHeader}`}
          >
            {[
              "Código",
              "Data",
              "Andaime",
              "Empresa",
              "Classificação",
              "Responsável",
              "Prazo",
              "Status",
              "",
            ].map((h, i) => (
              <p
                key={i}
                className={
                  surface.tableHeaderCellMuted + " " +
                  (i === 0
                    ? "col-span-1"
                    : i === 1
                      ? "col-span-1"
                      : i === 2
                        ? "col-span-2"
                        : i === 3
                          ? "col-span-2"
                          : i === 4
                            ? "col-span-1"
                            : i === 5
                              ? "col-span-2"
                              : i === 6
                                ? "col-span-1"
                                : i === 7
                                  ? "col-span-1"
                                  : "col-span-1")
                }
              >
                {h}
              </p>
            ))}
          </div>
          <div className={surface.listDivider}>
            {filtered.map((nc, index) => {
              const company = nc.companyId ?? nc.scaffold.company ?? "-";
              const responsible = nc.responsibleUser?.name ?? "-";
              const overdue = isOverdue(nc);

              return (
                <Link
                  key={nc.id}
                  href={"/nao-conformidades/" + nc.id}
                  className={
                    `group andcheck-motion andcheck-icon-nudge flex items-center px-4 py-3 xl:grid xl:grid-cols-12 xl:gap-4 ${surface.rowPrimaryInteractive} ` +
                    (index % 2 === 1 ? surface.rowStripedOdd : surface.rowStripedEven)
                  }
                >
                  <div className="flex items-center gap-3 flex-1 xl:contents">
                    <div className="w-7 h-7 bg-primary/8 flex items-center justify-center shrink-0 xl:hidden">
                      <AlertTriangle className="w-3.5 h-3.5 text-primary/40" />
                    </div>
                    <div className="flex-1 xl:contents min-w-0">
                      <p
                        className={`xl:col-span-1 text-foreground ${typography.code}`}
                      >
                        {nc.code}
                      </p>
                      <div className="xl:col-span-1 hidden xl:flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-muted-foreground/30 shrink-0" />
                        <p
                          className={`${typography.sectionDescription} text-muted-foreground`}
                        >
                          {format(parseISO(nc.createdAt), "dd/MM/yy")}
                        </p>
                      </div>
                      <div className="xl:col-span-2 min-w-0">
                        <p
                          className={`truncate text-foreground ${typography.bodyStrong}`}
                        >
                          {nc.scaffold.code}
                        </p>
                        <p
                          className={`truncate text-muted-foreground ${typography.panelSubtitle}`}
                        >
                          {nc.scaffold.area}
                        </p>
                      </div>
                      <p
                        className={`hidden truncate text-muted-foreground xl:col-span-2 xl:block ${typography.sectionDescription}`}
                      >
                        {company}
                      </p>
                      <div className="hidden xl:flex xl:col-span-1 items-center">
                        <NonConformityBadge
                          value={nc.classification}
                          kind="classification"
                        />
                      </div>
                      <div className="xl:col-span-2 hidden xl:flex items-center gap-1">
                        <User className="w-3 h-3 text-muted-foreground/30 shrink-0" />
                        <p
                          className={`truncate text-muted-foreground ${typography.sectionDescription}`}
                        >
                          {responsible}
                        </p>
                      </div>
                      <p
                        className={
                          `hidden xl:block xl:col-span-1 ${typography.codeMuted} ` +
                          (overdue
                            ? "text-red-700 font-bold"
                            : "text-muted-foreground")
                        }
                      >
                        {nc.dueDate
                          ? format(parseISO(nc.dueDate), "dd/MM/yy")
                          : "-"}
                      </p>
                      <div className="hidden xl:flex xl:col-span-1 items-center">
                        <NonConformityBadge value={nc.status} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 xl:col-span-1 xl:justify-end">
                      <div className="xl:hidden">
                        <NonConformityBadge value={nc.status} />
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground/20 group-hover:text-muted-foreground" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className={surface.panelFooter}>
            <p
              className={`${typography.panelSubtitle} text-muted-foreground/40`}
            >
              {filtered.length} registro(s) · Controle de tratativas · AndCheck
              AndCheck
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
