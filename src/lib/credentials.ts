import "server-only";

import { resolveAuditRequestContext } from "@/lib/audit-context";
import { isLoginLocked, recordFailedLogin } from "@/lib/login-attempts";
import { LEGACY_TEMPORARY_PASSWORD } from "@/lib/password-security";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

export type VerifiedUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  companyId: string;
  workspaceId: string;
  mustChangePassword: boolean;
};

/**
 * Confere e-mail e senha. Usado pelo login do site (src/auth.ts) e pelo login
 * do app (/api/mobile/login), para os dois seguirem as mesmas regras:
 * conta ativa, bloqueio após senhas erradas e troca obrigatória da senha antiga.
 */
export async function verifyCredentials(
  rawEmail: unknown,
  rawPassword: unknown,
): Promise<VerifiedUser | null> {
  if (!rawEmail || !rawPassword) return null;
  const email = String(rawEmail).trim().toLowerCase();
  const password = String(rawPassword);
  if (email.length > 254 || password.length > 256) return null;

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !user.is_active) return null;

  // Depois de várias senhas erradas, a conta fica bloqueada por 15 min,
  // mesmo que a próxima senha esteja certa.
  if (await isLoginLocked(user.id)) return null;

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const requestContext = await resolveAuditRequestContext().catch(() => null);
    await recordFailedLogin(user, requestContext ?? {});
    return null;
  }

  let mustChangePassword = user.must_change_password;

  // A senha fixa antiga é pública: quem ainda entra com ela é levado a
  // criar uma senha nova antes de usar o sistema.
  if (password === LEGACY_TEMPORARY_PASSWORD && !user.must_change_password) {
    mustChangePassword = true;
    await prisma.user
      .update({
        where: { id: user.id },
        data: { must_change_password: true },
      })
      .catch((error: unknown) => {
        console.error("Falha ao marcar troca de senha obrigatória:", error);
      });
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyId: user.companyId,
    workspaceId: user.workspaceId,
    mustChangePassword,
  };
}
