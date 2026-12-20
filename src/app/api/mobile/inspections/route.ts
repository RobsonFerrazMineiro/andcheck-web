import { requireAnyPermission } from "@/lib/authz";
import { dataScopeWhere, getDataScope } from "@/lib/data-scope";
import { toInspectionSummary } from "@/lib/mobile/dto";
import { mobileRoute } from "@/lib/mobile/route";
import { prisma } from "@/lib/prisma";

/** Até 12 meses / 500 inspeções: o app guarda no celular para a lista e o gráfico do Painel. */
const MONTHS = 12;
const LIMIT = 500;

export const GET = mobileRoute(async () => {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();
  const since = new Date();
  since.setMonth(since.getMonth() - MONTHS, 1);
  since.setHours(0, 0, 0, 0);

  const rows = await prisma.inspection.findMany({
    where: { ...dataScopeWhere(scope), date: { gte: since } },
    orderBy: { date: "desc" },
    take: LIMIT,
    select: {
      id: true,
      scaffold_id: true,
      scaffold_code: true,
      date: true,
      inspector_name: true,
      result: true,
      validity_days: true,
      photos: true,
      scaffold: {
        select: { code: true, location: true, area: true, tenantCompany: { select: { name: true } } },
      },
      _count: {
        select: {
          checklist: { where: { value: "CL_FAIL" } },
          signatures: true,
        },
      },
    },
  });

  const now = new Date();
  return Response.json({
    inspections: rows.map((row) => toInspectionSummary(row, now)),
    syncedAt: now.toISOString(),
  });
});
