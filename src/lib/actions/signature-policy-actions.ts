"use server";

import { prisma } from "@/lib/prisma";
import { requireAnyPermission } from "@/lib/authz";
import { dataScopeWhere, getDataScope } from "@/lib/data-scope";
import { requiredId } from "@/lib/input-validation";
import { pickSignaturePolicy } from "@/lib/signature-requirements";

const policyInclude = {
  requirements: {
    include: { role: true },
    orderBy: { sort_order: "asc" as const },
  },
};

export async function getInspectionSignaturePolicies() {
  await requireAnyPermission([
    "inspections.create",
    "inspections.finalize",
    "signature_policies.manage",
  ]);

  return prisma.inspectionSignaturePolicy.findMany({
    orderBy: [{ is_default: "desc" }, { name: "asc" }],
    include: policyInclude,
  });
}

export async function getInspectionSignerOptions() {
  await requireAnyPermission(["inspections.create", "inspections.finalize"]);
  const scope = await getDataScope();
  const workspaceIds = scope.workspaceIds ?? [scope.actorWorkspaceId];

  const users = await prisma.user.findMany({
    where: {
      is_active: true,
      ...(scope.isGlobal ? {} : { workspaceId: { in: workspaceIds } }),
    },
    orderBy: [{ tenantCompany: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      company: true,
      companyId: true,
      department: true,
      position: true,
      tenantCompany: { select: { id: true, name: true } },
      roles: {
        select: {
          role: { select: { code: true, name: true } },
        },
      },
    },
  });

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    companyId: user.companyId,
    companyName: user.tenantCompany.name,
    legacyCompanyName: user.company,
    department: user.department,
    position: user.position,
    roles: user.roles.map((userRole) => ({
      code: userRole.role.code,
      name: userRole.role.name,
    })),
  }));
}

export async function resolveInspectionSignaturePolicyForScaffold(
  scaffoldId: string,
) {
  await requireAnyPermission([
    "inspections.create",
    "inspections.finalize",
    "signature_policies.manage",
  ]);
  const scope = await getDataScope();
  const parsedScaffoldId = requiredId(scaffoldId, "Andaime");

  const scaffold = await prisma.scaffold.findFirst({
    where: { id: parsedScaffoldId, ...dataScopeWhere(scope) },
    select: {
      company: true,
      area: true,
      type: true,
    },
  });

  if (!scaffold) return null;

  const policies = await prisma.inspectionSignaturePolicy.findMany({
    where: { is_active: true },
    include: policyInclude,
  });

  return pickSignaturePolicy(policies, scaffold);
}
