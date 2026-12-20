import { verifyCredentials } from "@/lib/credentials";
import { AuditAction, AuditEntityType, createAuditLog } from "@/lib/audit";
import {
  issueMobileToken,
  MOBILE_TOKEN_MAX_AGE_SECONDS,
  requestProtocol,
} from "@/lib/mobile/auth-token";
import { getMobileProfile } from "@/lib/mobile/profile";
import { mobileError } from "@/lib/mobile/route";
import { createSessionKey } from "@/lib/password-security";
import { sanitizeForLog } from "@/lib/safe-log";

/** Login do app: devolve o token que o app envia em "Authorization: Bearer". */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    password?: unknown;
  } | null;

  try {
    const user = await verifyCredentials(body?.email, body?.password);
    if (!user) {
      return mobileError(401, "E-mail ou senha incorretos.", "invalid_credentials");
    }
    if (user.mustChangePassword) {
      return mobileError(
        403,
        "Troque sua senha no site do AndCheck antes de usar o app.",
        "must_change_password",
      );
    }

    const now = Date.now();
    const token = await issueMobileToken(user, {
      protocol: requestProtocol(request),
      sessionKey: createSessionKey(),
      now,
    });

    await createAuditLog({
      user: {
        id: user.id,
        name: user.name,
        companyId: user.companyId,
        workspaceId: user.workspaceId,
      },
      entityType: AuditEntityType.USER,
      entityId: user.id,
      entityLabel: user.email,
      action: AuditAction.LOGIN,
      description: `${user.email} acessou o AndCheck pelo app`,
      newValue: { client: "mobile" },
      companyId: user.companyId,
      workspaceId: user.workspaceId,
    });

    return Response.json({
      token,
      expiresAt: new Date(now + MOBILE_TOKEN_MAX_AGE_SECONDS * 1_000).toISOString(),
      user: await getMobileProfile(user.id),
    });
  } catch (error) {
    console.error("Mobile login failed:", sanitizeForLog(error));
    return mobileError(500, "Não foi possível entrar agora. Tente de novo.");
  }
}
