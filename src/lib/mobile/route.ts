import "server-only";

import {
  AuthorizationError,
  getCurrentUserAccess,
  type CurrentUserAccess,
} from "@/lib/authz";
import { sanitizeForLog } from "@/lib/safe-log";
import { isRedirectError } from "next/dist/client/components/redirect-error";

export function mobileError(status: number, error: string, code?: string) {
  return Response.json({ error, ...(code ? { code } : {}) }, { status });
}

/**
 * Envolve uma rota do app: exige login (token do app ou cookie), bloqueia
 * quem precisa trocar a senha e transforma erros de permissão em JSON.
 */
export function mobileRoute<Ctx>(
  handler: (access: CurrentUserAccess, request: Request, ctx: Ctx) => Promise<Response>,
) {
  return async (request: Request, ctx: Ctx) => {
    try {
      const access = await getCurrentUserAccess();
      if (!access) {
        return mobileError(401, "Sessão expirada. Entre novamente.", "unauthenticated");
      }
      if (access.mustChangePassword) {
        return mobileError(
          403,
          "Troque sua senha no site do AndCheck antes de usar o app.",
          "must_change_password",
        );
      }
      return await handler(access, request, ctx);
    } catch (error) {
      if (isRedirectError(error)) {
        return mobileError(401, "Sessão expirada. Entre novamente.", "unauthenticated");
      }
      if (error instanceof AuthorizationError) {
        return mobileError(403, error.message, "forbidden");
      }
      console.error("Mobile API error:", sanitizeForLog(error));
      return mobileError(500, "Não foi possível concluir. Tente de novo.");
    }
  };
}
