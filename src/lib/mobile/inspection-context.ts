import "server-only";

import { getScaffolds } from "@/lib/actions/scaffold-actions";
import { getActiveNonConformitiesForInspection } from "@/lib/actions/inspection-actions";
import type { CurrentUserAccess } from "@/lib/authz";
import checklistTemplate from "@/lib/checklist-template";
import { getDataScope } from "@/lib/data-scope";
import { prisma } from "@/lib/prisma";
import {
  defaultSignerId,
  eligibleSignersForRequirement,
  normalizeSignatureRequirement,
  pickSignaturePolicy,
} from "@/lib/signature-requirements";

/**
 * Tudo o que o app precisa para fazer uma inspeção sem internet: checklist,
 * assinaturas exigidas em cada andaime (com quem pode assinar) e andaimes
 * bloqueados por não conformidade ativa. O servidor confere tudo de novo
 * quando a inspeção chega.
 */
export async function getMobileInspectionContext(access: CurrentUserAccess) {
  const scope = await getDataScope();
  const workspaceIds = scope.workspaceIds ?? [scope.actorWorkspaceId];

  const [scaffolds, activeNonConformities, policies, users] = await Promise.all([
    getScaffolds(),
    getActiveNonConformitiesForInspection(),
    prisma.inspectionSignaturePolicy.findMany({
      where: { is_active: true },
      include: {
        requirements: {
          include: { role: true },
          orderBy: { sort_order: "asc" },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        is_active: true,
        ...(scope.isGlobal ? {} : { workspaceId: { in: workspaceIds } }),
      },
      orderBy: [{ tenantCompany: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        position: true,
        department: true,
        companyId: true,
        workspaceId: true,
        tenantCompany: { select: { name: true } },
        roles: { select: { role: { select: { code: true, name: true } } } },
      },
    }),
  ]);

  const signers = users.map((user) => ({
    id: user.id,
    name: user.name,
    companyName: user.tenantCompany.name,
    position: user.position ?? user.department ?? user.roles[0]?.role.name ?? null,
    companyId: user.companyId,
    workspaceId: user.workspaceId,
    roleCodes: user.roles.map((userRole) => userRole.role.code),
  }));

  const blockedScaffoldIds = Array.from(
    new Set(
      (activeNonConformities as { scaffoldId: string }[]).map((nc) => nc.scaffoldId),
    ),
  );

  const signatureRequirements: Record<
    string,
    {
      policyName: string;
      requirements: {
        roleCode: string;
        label: string;
        minCount: number;
        signerIds: string[];
        defaultSignerId: string | null;
      }[];
    } | null
  > = {};

  const signersFor = (roleCode: string, scaffold: (typeof scaffolds)[number]) => {
    const eligible = eligibleSignersForRequirement(signers, roleCode, scaffold, access);
    return {
      signerIds: eligible.map((signer) => signer.id),
      defaultSignerId: defaultSignerId(eligible, {
        responsibleUserId: scaffold.responsibleUserId,
        currentUserId: access.userId,
      }),
    };
  };

  for (const scaffold of scaffolds) {
    const policy = pickSignaturePolicy(policies, scaffold);
    if (!policy) {
      signatureRequirements[scaffold.id] = null;
      continue;
    }
    signatureRequirements[scaffold.id] = {
      policyName: policy.name.replace("HSE Empresa", "HSE autorizado"),
      requirements: policy.requirements
        .filter((requirement) => requirement.is_required)
        .map((requirement) => ({
          roleCode: requirement.role_code,
          label:
            normalizeSignatureRequirement(requirement.role_code) === "HSE_AUTORIZADO"
              ? "HSE autorizado"
              : (requirement.label ?? requirement.role.name),
          minCount: requirement.min_count,
          ...signersFor(requirement.role_code, scaffold),
        })),
    };
  }

  return {
    checklist: checklistTemplate,
    validityOptions: [3, 7, 14, 30],
    blockedScaffoldIds,
    signatureRequirements,
    signers: signers.map(({ id, name, companyName, position }) => ({
      id,
      name,
      companyName,
      position,
    })),
    syncedAt: new Date().toISOString(),
  };
}
