import { redirect } from "next/navigation";
import { connection } from "next/server";

import { OnlineOnlyNotice } from "@/components/offline/online-only-notice";
import { getAuditLogs } from "@/lib/audit";
import { canCurrentUser } from "@/lib/authz";
import { surface } from "@/lib/design-system";
import { AuditoriaClient } from "./auditoria-client";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function multiValue(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return Array.from(
    new Set(
      values
        .flatMap((item) => item.split(","))
        .map((item) => item.trim())
        .filter((item) => item && item !== "all"),
    ),
  ).slice(0, 30);
}

function sortOrder(value: string | string[] | undefined): "asc" | "desc" {
  return single(value) === "asc" ? "asc" : "desc";
}

type AuditLogItem = Awaited<ReturnType<typeof getAuditLogs>>["items"][number];

function mapAuditRow(item: AuditLogItem) {
  return {
    id: item.id,
    userName: item.userName,
    userRole: item.userRole,
    entityType: item.entityType,
    entityId: item.entityId,
    entityLabel: item.entityLabel,
    action: item.action,
    description: item.description,
    oldValue: item.oldValue,
    newValue: item.newValue,
    ipAddress: item.ipAddress,
    userAgent: item.userAgent,
    sessionId: item.sessionId,
    browserName: item.browserName,
    osName: item.osName,
    deviceType: item.deviceType,
    workspaceId: item.workspaceId,
    companyId: item.companyId,
    createdAt: item.createdAt.toISOString(),
  };
}

export default async function AuditoriaPage({ searchParams }: Props) {
  await connection();

  const canViewAudit =
    (await canCurrentUser("audit.view")) ||
    (await canCurrentUser("logs.view")) ||
    (await canCurrentUser("permissions.manage"));

  if (!canViewAudit) redirect("/dashboard");

  const params = (await searchParams) ?? {};
  const page = Number(single(params.page) ?? "1");
  const auditFilters = {
    search: single(params.search),
    action: multiValue(params.action),
    entityType: multiValue(params.entityType),
    user: single(params.user),
    company: single(params.company),
    workspace: single(params.workspace),
    status: single(params.status),
    scaffoldTag: single(params.scaffoldTag),
    dateFrom: single(params.dateFrom),
    dateTo: single(params.dateTo),
    order: sortOrder(params.order),
  };
  const currentPage = Number.isFinite(page) && page > 0 ? page : 1;
  const [result, exportResult] = await Promise.all([
    getAuditLogs({
      ...auditFilters,
      page: currentPage,
      pageSize: 25,
    }),
    getAuditLogs({
      ...auditFilters,
      page: 1,
      pageSize: 1000,
    }),
  ]);

  const rows = result.items.map(mapAuditRow);
  const exportRows = exportResult.items.map(mapAuditRow);

  return (
    <div className={surface.pageStack}>
      <OnlineOnlyNotice moduleName="Auditoria" />
      <AuditoriaClient
        rows={rows}
        exportRows={exportRows}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        filters={{
          search: single(params.search) ?? "",
          action: multiValue(params.action),
          entityType: multiValue(params.entityType),
          user: single(params.user) ?? "",
          company: single(params.company) ?? "",
          workspace: single(params.workspace) ?? "",
          status: single(params.status) ?? "",
          scaffoldTag: single(params.scaffoldTag) ?? "",
          dateFrom: single(params.dateFrom) ?? "",
          dateTo: single(params.dateTo) ?? "",
          order: sortOrder(params.order),
        }}
      />
    </div>
  );
}
