import { getScaffoldById } from "@/lib/actions/scaffold-actions";
import { toScaffoldDetail } from "@/lib/mobile/dto";
import { mobileError, mobileRoute } from "@/lib/mobile/route";

export const GET = mobileRoute(
  async (_access, _request, { params }: { params: Promise<{ id: string }> }) => {
    const { id } = await params;
    const scaffold = await getScaffoldById(id);
    if (!scaffold) return mobileError(404, "Andaime não encontrado.", "not_found");
    return Response.json({ scaffold: toScaffoldDetail(scaffold) });
  },
);
