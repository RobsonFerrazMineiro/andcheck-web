import "server-only";

import { prisma } from "@/lib/prisma";
import { sanitizeForLog } from "@/lib/safe-log";
import { AuditAction, AuditEntityType } from "@prisma/client";

/**
 * Bloqueio de login por conta, guardado no banco.
 *
 * O limite por IP em memória (rate-limit.ts) não é compartilhado entre as
 * instâncias da Vercel. Este controle conta as senhas erradas de cada conta
 * na tabela de auditoria, que todas as instâncias enxergam, sem precisar de
 * tabela nova. As falhas são gravadas como LOGIN com newValue.failed = true e
 * sem userId, para não contarem como "último acesso" no perfil.
 */
export const LOGIN_MAX_FAILED_ATTEMPTS = 5;
export const LOGIN_LOCK_WINDOW_MS = 15 * 60 * 1_000;

type LoginAttemptUser = {
  id: string;
  email: string;
  companyId: string;
  workspaceId: string;
};

export async function countRecentFailedLogins(
  userId: string,
  now: Date = new Date(),
) {
  return prisma.auditLog.count({
    where: {
      entityType: AuditEntityType.USER,
      entityId: userId,
      action: AuditAction.LOGIN,
      createdAt: { gte: new Date(now.getTime() - LOGIN_LOCK_WINDOW_MS) },
      newValue: { path: ["failed"], equals: true },
    },
  });
}

export async function isLoginLocked(userId: string) {
  try {
    return (await countRecentFailedLogins(userId)) >= LOGIN_MAX_FAILED_ATTEMPTS;
  } catch (error) {
    // Se a auditoria estiver fora, o login segue protegido pelo limite por IP.
    console.error("Login lock check failed:", sanitizeForLog(error));
    return false;
  }
}

export async function recordFailedLogin(
  user: LoginAttemptUser,
  context: {
    ipAddress?: string | null;
    userAgent?: string | null;
    browserName?: string | null;
    osName?: string | null;
    deviceType?: string | null;
  } = {},
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: null,
        userName: null,
        entityType: AuditEntityType.USER,
        entityId: user.id,
        entityLabel: user.email,
        action: AuditAction.LOGIN,
        description: `Tentativa de login com senha incorreta para ${user.email}`,
        newValue: { failed: true },
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        browserName: context.browserName ?? null,
        osName: context.osName ?? null,
        deviceType: context.deviceType ?? null,
        companyId: user.companyId,
        workspaceId: user.workspaceId,
      },
    });
  } catch (error) {
    console.error("Failed login audit failed:", sanitizeForLog(error));
  }
}
