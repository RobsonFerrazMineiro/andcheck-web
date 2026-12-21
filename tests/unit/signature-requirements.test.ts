import { describe, expect, it } from "vitest";

import {
  defaultSignerId,
  eligibleSignersForRequirement,
  pickSignaturePolicy,
  signatureRoleMatchesRequirement,
} from "@/lib/signature-requirements";

describe("regras de assinatura", () => {
  it("aceita perfis equivalentes para cada exigência", () => {
    expect(signatureRoleMatchesRequirement("ENCARREGADO", "SUPERVISOR_ENCARREGADO")).toBe(true);
    expect(signatureRoleMatchesRequirement("HSE_HYDRO", "HSE_EMPRESA")).toBe(true);
    expect(signatureRoleMatchesRequirement("AUDITOR", "HSE_EMPRESA")).toBe(false);
  });

  it("escolhe a política mais específica para o andaime", () => {
    const policies = [
      { id: "padrao", is_default: true, company: null, area: null, scaffold_type: null },
      { id: "area", is_default: false, company: null, area: "Utilidades", scaffold_type: null },
      { id: "outra", is_default: false, company: "Outra", area: null, scaffold_type: null },
    ];
    expect(
      pickSignaturePolicy(policies, { company: "KW", area: "Utilidades", type: "tubular" })?.id,
    ).toBe("area");
    expect(
      pickSignaturePolicy(policies, { company: "KW", area: "Digestão", type: "tubular" })?.id,
    ).toBe("padrao");
  });

  it("filtra assinantes por perfil, workspace e empresa montadora", () => {
    const signers = [
      { id: "enc-montadora", companyId: "c1", workspaceId: "w1", roleCodes: ["ENCARREGADO"] },
      { id: "enc-outra", companyId: "c2", workspaceId: "w1", roleCodes: ["ENCARREGADO"] },
      { id: "enc-outro-ws", companyId: "c1", workspaceId: "w2", roleCodes: ["ENCARREGADO"] },
      { id: "hse", companyId: "c1", workspaceId: "w1", roleCodes: ["HSE_EMPRESA"] },
    ];
    const scaffold = { companyId: "c1", workspaceId: "w1" };

    expect(
      eligibleSignersForRequirement(signers, "SUPERVISOR_ENCARREGADO", scaffold, {
        companyId: "c1",
        roleCodes: ["HSE_EMPRESA"],
      }).map((signer) => signer.id),
    ).toEqual(["enc-montadora"]);

    expect(
      eligibleSignersForRequirement(signers, "SUPERVISOR_ENCARREGADO", scaffold, {
        companyId: "c9",
        roleCodes: ["SUPER_ADMIN"],
      }).map((signer) => signer.id),
    ).toEqual(["enc-montadora"]);

    // A empresa montadora vinculada no cadastro vale mais que a empresa do registro.
    expect(
      eligibleSignersForRequirement(
        signers,
        "SUPERVISOR_ENCARREGADO",
        { ...scaffold, mountingCompanyId: "c2" },
        { companyId: "c9", roleCodes: ["HSE_GERENCIADORA"] },
      ).map((signer) => signer.id),
    ).toEqual(["enc-outra"]);

    expect(
      eligibleSignersForRequirement(signers, "HSE_EMPRESA", scaffold, {
        companyId: "c1",
        roleCodes: ["SUPER_ADMIN"],
      }).map((signer) => signer.id),
    ).toEqual(["hse"]);
  });

  it("já escolhe o responsável técnico, senão quem está logado, senão o primeiro", () => {
    const eligible = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(defaultSignerId(eligible, { responsibleUserId: "c", currentUserId: "b" })).toBe("c");
    expect(defaultSignerId(eligible, { responsibleUserId: "x", currentUserId: "b" })).toBe("b");
    expect(defaultSignerId(eligible, {})).toBe("a");
    expect(defaultSignerId([], {})).toBeNull();
  });
});
