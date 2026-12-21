import "server-only";

import { prisma } from "@/lib/prisma";
import { getRoleLabel, roleHasPermission } from "@/lib/rbac";

const LEGACY_ROLE_CODES: Record<string, string> = {
  admin: "SUPER_ADMIN",
  inspector: "HSE_EMPRESA",
};

/** Dados da pessoa logada que o app mostra e usa para esconder botões. */
export async function getMobileProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: true }, orderBy: { assigned_at: "asc" } },
      tenantCompany: { select: { name: true } },
      workspace: { select: { name: true } },
    },
  });
  if (!user) return null;

  const roleCodes =
    user.roles.length > 0
      ? user.roles.map((userRole) => userRole.role.code)
      : [LEGACY_ROLE_CODES[user.role] ?? "AUDITOR"];
  const can = (permission: Parameters<typeof roleHasPermission>[1]) =>
    roleCodes.some((roleCode) => roleHasPermission(roleCode, permission));

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roleLabel: getRoleLabel(roleCodes[0]),
    companyName: user.tenantCompany?.name ?? null,
    workspaceName: user.workspace?.name ?? null,
    permissions: {
      inspect: can("inspections.create") || can("inspections.finalize"),
      createScaffold: can("scaffolds.create"),
      completeAssembly: can("scaffolds.complete_assembly"),
    },
  };
}

export type MobileProfile = NonNullable<Awaited<ReturnType<typeof getMobileProfile>>>;
