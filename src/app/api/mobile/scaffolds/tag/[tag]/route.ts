import { getScaffoldById } from "@/lib/actions/scaffold-actions";
import { dataScopeWhere, getDataScope } from "@/lib/data-scope";
import { parseScaffoldTagFromQr } from "@/lib/mobile/qr";
import { toScaffoldDetail } from "@/lib/mobile/dto";
import { mobileError, mobileRoute } from "@/lib/mobile/route";
import { prisma } from "@/lib/prisma";

/**
 * Leitura do QR pelo app. Aceita a TAG ou o link impresso na etiqueta
 * (.../qr/AND-2026-0001) e só encontra andaimes que a pessoa pode ver.
 */
export const GET = mobileRoute(
  async (_access, _request, { params }: { params: Promise<{ tag: string }> }) => {
    const tag = parseScaffoldTagFromQr(decodeURIComponent((await params).tag));
    if (!tag) return mobileError(400, "QR não reconhecido.", "invalid_qr");

    const scope = await getDataScope();
    const found = await prisma.scaffold.findFirst({
      where: { OR: [{ tag }, { code: tag }, { id: tag }], ...dataScopeWhere(scope) },
      select: { id: true },
    });
    const scaffold = found ? await getScaffoldById(found.id) : null;
    if (!scaffold) {
      return mobileError(404, "Andaime não encontrado ou fora do seu acesso.", "not_found");
    }
    return Response.json({ scaffold: toScaffoldDetail(scaffold) });
  },
);
