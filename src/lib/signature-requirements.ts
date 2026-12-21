/**
 * Regras de quem pode assinar cada exigência da política de assinaturas.
 * Usadas ao gravar a inspeção (inspection-actions) e pelo app, que precisa
 * saber de antemão quem aparece na lista de cada assinatura.
 */

export const SIGNATURE_REQUIREMENT_ELIGIBLE_ROLES: Record<string, string[]> = {
  SUPERVISOR_ENCARREGADO: [
    "SUPERVISOR",
    "ENCARREGADO",
    "SUPERVISOR_ENCARREGADO",
  ],
  HSE_AUTORIZADO: ["HSE_EMPRESA", "HSE_GERENCIADORA", "HSE_HYDRO"],
};

/**
 * Empresa cujo Supervisor/Encarregado assina pelo andaime: a empresa
 * montadora escolhida no cadastro. Andaimes antigos sem montadora vinculada
 * continuam usando a empresa do registro.
 */
export function operationalCompanyIdForScaffold(scaffold: {
  companyId: string;
  mountingCompanyId?: string | null;
}) {
  return scaffold.mountingCompanyId || scaffold.companyId;
}

export function normalizeSignatureRequirement(code: string) {
  if (code === "HSE_EMPRESA") return "HSE_AUTORIZADO";
  return code;
}

export function signatureRoleMatchesRequirement(
  roleCode: string,
  requirementCode: string,
) {
  if (roleCode === requirementCode) return true;
  const eligibleRoles =
    SIGNATURE_REQUIREMENT_ELIGIBLE_ROLES[
      normalizeSignatureRequirement(requirementCode)
    ];
  return eligibleRoles?.includes(roleCode) ?? false;
}

type PolicyLike = {
  is_default: boolean;
  company: string | null;
  area: string | null;
  scaffold_type: string | null;
};

/** Política mais específica que vale para o andaime (empresa > área > tipo > padrão). */
export function pickSignaturePolicy<P extends PolicyLike>(
  policies: P[],
  scaffold: { company: string | null; area: string; type: string },
): P | null {
  const matching = policies
    .map((policy) => {
      let score = policy.is_default ? 1 : 0;

      if (policy.company) {
        if (policy.company !== scaffold.company) return null;
        score += 8;
      }

      if (policy.area) {
        if (policy.area !== scaffold.area) return null;
        score += 4;
      }

      if (policy.scaffold_type) {
        if (policy.scaffold_type !== scaffold.type) return null;
        score += 2;
      }

      return { policy, score };
    })
    .filter((item): item is { policy: P; score: number } => Boolean(item))
    .sort((a, b) => b.score - a.score);

  return matching[0]?.policy ?? null;
}

export type SignerCandidate = {
  id: string;
  companyId: string;
  workspaceId: string;
  roleCodes: string[];
};

/**
 * Quem pode assinar uma exigência para este andaime, seguindo as mesmas
 * checagens feitas ao gravar a inspeção.
 */
export function eligibleSignersForRequirement<S extends SignerCandidate>(
  signers: S[],
  requirementCode: string,
  scaffold: { companyId: string; workspaceId: string; mountingCompanyId?: string | null },
  actor: { companyId: string; roleCodes: string[] },
): S[] {
  const normalized = normalizeSignatureRequirement(requirementCode);
  const operationalCompanyId = operationalCompanyIdForScaffold(scaffold);
  const actorIsScopedHse =
    !actor.roleCodes.includes("SUPER_ADMIN") &&
    actor.roleCodes.some((roleCode) =>
      signatureRoleMatchesRequirement(roleCode, requirementCode),
    );

  return signers.filter((signer) => {
    if (!signer.roleCodes.some((code) => signatureRoleMatchesRequirement(code, requirementCode))) {
      return false;
    }
    if (signer.workspaceId !== scaffold.workspaceId) return false;
    // Supervisor/Encarregado sempre da montadora do andaime, para todos os perfis.
    if (
      normalized === "SUPERVISOR_ENCARREGADO" &&
      signer.companyId !== operationalCompanyId
    ) {
      return false;
    }
    if (
      normalized === "HSE_AUTORIZADO" &&
      actorIsScopedHse &&
      signer.companyId !== actor.companyId
    ) {
      return false;
    }
    return true;
  });
}

/**
 * Quem já vem escolhido para assinar: o responsável técnico do andaime, se ele
 * puder assinar; senão a pessoa logada; senão o primeiro da lista.
 */
export function defaultSignerId(
  eligible: { id: string }[],
  preferred: { responsibleUserId?: string | null; currentUserId?: string | null },
) {
  return (
    eligible.find((signer) => signer.id === preferred.responsibleUserId)?.id ??
    eligible.find((signer) => signer.id === preferred.currentUserId)?.id ??
    eligible[0]?.id ??
    null
  );
}
