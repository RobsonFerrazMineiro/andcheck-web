import { getScaffolds } from "@/lib/actions/scaffold-actions";
import { toScaffoldSummary } from "@/lib/mobile/dto";
import { mobileRoute } from "@/lib/mobile/route";

/** Lista completa (sem desmontados): o app guarda no celular para usar offline. */
export const GET = mobileRoute(async () => {
  const scaffolds = await getScaffolds();
  return Response.json({
    scaffolds: scaffolds.map(toScaffoldSummary),
    syncedAt: new Date().toISOString(),
  });
});
