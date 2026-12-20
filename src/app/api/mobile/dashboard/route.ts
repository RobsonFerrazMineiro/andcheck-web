import { getScaffolds } from "@/lib/actions/scaffold-actions";
import { buildMobileDashboard, toScaffoldSummary } from "@/lib/mobile/dto";
import { mobileRoute } from "@/lib/mobile/route";

export const GET = mobileRoute(async () => {
  const scaffolds = (await getScaffolds()).map(toScaffoldSummary);
  return Response.json(buildMobileDashboard(scaffolds));
});
