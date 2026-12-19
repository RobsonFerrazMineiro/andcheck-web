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
import { useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import { StatusBadge } from "@/components/shared/status-badge";
import { getEffectiveInspectionStatus } from "@/lib/scaffold-status";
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
import { getExpirationFilterLabel } from "@/lib/filter-labels";
import {
  getInspectionResultLabel,
  INSPECTION_RESULT_OPTIONS,
} from "@/lib/inspection-results";
import { useOfflineEntityCache } from "@/lib/offline/use-offline-entity-cache";
import {
  inspectionResultTone,
  SEMANTIC_TONE_CLASSES,
} from "@/lib/semantic-tones";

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
}: {
  initialData: InspectionRow[];
  canCreateInspection: boolean;
}) {
  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("all");
  const [expirationFilter, setExpirationFilter] = useState("all");
  const {
    data: inspections,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineEntityCache({
    storeName: "inspections",
    initialData,
  });

  const today = new Date();
  const filtered = inspections.filter((i) => {
    const matchSearch =
      !search ||
      i.scaffold_code.toLowerCase().includes(search.toLowerCase()) ||
      i.inspector_name.toLowerCase().includes(search.toLowerCase());
    const matchResult = resultFilter === "all" || i.result === resultFilter;
    const expiresAt =
      i.validity_days > 0 ? addDays(parseISO(i.date), i.validity_days) : null;
    const daysToExpire = expiresAt
      ? differenceInCalendarDays(expiresAt, today)
      : null;
    const matchExpiration =
      expirationFilter === "all" ||
      (expirationFilter === "expiring_soon" &&
        daysToExpire !== null &&
        daysToExpire > 0 &&
        daysToExpire <= 7) ||
      (expirationFilter === "expiring_today" && daysToExpire === 0);
    return matchSearch && matchResult && matchExpiration;
  });
  const resultSummary =
    resultFilter === "all"
      ? "Todos resultados"
      : getInspectionResultLabel(resultFilter);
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
            <ClipboardCheck className="size-4" />
            AndCheck • Inspeções
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Histórico de Inspeções
          </h1>
          <p
            className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}
          >
            {inspections.length} registros no sistema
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

      <MobileFilterPanel
        description="Busque e refine o histórico de inspeções."
        summary={`${filtered.length}/${inspections.length} · ${resultSummary} · ${expirationSummary}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${inspections.length}`}
          contentClassName="grid gap-3 md:grid-cols-[1fr_180px_180px]"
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
          <Select value={resultFilter} onValueChange={setResultFilter}>
            <SelectTrigger className={`w-full ${control.selectSm}`}>
              <SelectValue placeholder="Resultado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Resultados</SelectItem>
              {INSPECTION_RESULT_OPTIONS.map((option) => (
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
        </FilterShell>
      </MobileFilterPanel>

      {filtered.length !== inspections.length && (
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
            {filtered.map((insp) => {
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
