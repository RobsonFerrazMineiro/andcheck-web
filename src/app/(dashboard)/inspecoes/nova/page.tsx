import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { getScaffolds } from "@/lib/actions/scaffold-actions";
import { getInspectionBlockReason } from "@/lib/scaffold-status";
import { getActiveNonConformitiesForInspection } from "@/lib/actions/inspection-actions";
import { getMyProfile } from "@/lib/actions/profile-actions";
import {
  getInspectionSignaturePolicies,
  getInspectionSignerOptions,
} from "@/lib/actions/signature-policy-actions";
import { canCurrentUser } from "@/lib/authz";
import { surface, typography } from "@/lib/design-system";
import { humanizeCode } from "@/lib/human-readable";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NovaInspecaoForm } from "./nova-inspecao-form";

type Props = {
  searchParams: Promise<{ scaffold_id?: string }>;
};

type InspectionScaffoldOptionRecord = {
  id: string;
  code: string;
  location: string;
  area: string;
  companyId: string;
  mountingCompanyId?: string | null;
  company: string | null;
  type: string;
  status: string;
  responsible: string;
  responsibleUserId?: string | null;
  height: number;
  width: number | null;
  length: number | null;
  max_load: number | null;
  validity_date: Date | null;
  inspections: Array<{
    date: Date;
    result: string;
  }>;
};

type ActiveNonConformityRecord = {
  id: string;
  code: string;
  scaffoldId: string;
  status: string;
};

type SignaturePolicyRecord = {
  id: string;
  name: string;
  company: string | null;
  area: string | null;
  scaffold_type: string | null;
  is_default: boolean;
  requirements: Array<{
    id: string;
    role_code: string;
    label: string | null;
    min_count: number;
    is_required: boolean;
    sort_order: number;
    role: {
      code: string;
      name: string;
    };
  }>;
};

type SignatureSignerRecord = {
  id: string;
  name: string;
  email: string;
  companyId: string;
  companyName: string;
  legacyCompanyName: string | null;
  department: string | null;
  position: string | null;
  roles: Array<{
    code: string;
    name: string;
  }>;
};

export default async function NovaInspecaoPage({ searchParams }: Props) {
  const canCreateInspection =
    (await canCurrentUser("inspections.create")) ||
    (await canCurrentUser("inspections.finalize"));
  if (!canCreateInspection) redirect("/inspecoes");

  const { scaffold_id: selectedScaffoldId } = await searchParams;
  const [raw, rawPolicies, rawSigners, activeNonConformities, profile] =
    await Promise.all([
      getScaffolds(),
      getInspectionSignaturePolicies(),
      getInspectionSignerOptions(),
      getActiveNonConformitiesForInspection(),
      getMyProfile(),
    ]);
  const scaffoldRecords = raw as InspectionScaffoldOptionRecord[];
  const signaturePolicyRecords = rawPolicies as SignaturePolicyRecord[];
  const signerRecords = rawSigners as SignatureSignerRecord[];
  const activeNonConformityRecords =
    activeNonConformities as ActiveNonConformityRecord[];
  const activeScaffoldIds = new Set(
    activeNonConformityRecords.map((nc) => nc.scaffoldId),
  );
  const blockedNonConformity = selectedScaffoldId
    ? activeNonConformityRecords.find(
        (nc) => nc.scaffoldId === selectedScaffoldId,
      )
    : undefined;

  if (blockedNonConformity && selectedScaffoldId) {
    return (
      <div className={`mx-auto max-w-2xl p-4 sm:p-5 ${surface.warningAlert}`}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <h1 className={`${typography.panelTitle} text-amber-950`}>
              Nova inspeção bloqueada
            </h1>
            <p className={`mt-2 leading-relaxed ${typography.sectionDescription}`}>
              Não é possível iniciar nova inspeção enquanto houver não
              conformidade ativa para este andaime.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className={`${surface.warningAlert} hover:bg-amber-100 ${typography.action}`}
              >
                <Link href={`/nao-conformidades/${blockedNonConformity.id}`}>
                Ver Não Conformidade
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className={`${surface.warningAlert} hover:bg-amber-100 ${typography.action}`}
              >
                <Link href={`/andaimes/${selectedScaffoldId}`}>
                Voltar ao andaime
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const scaffolds = scaffoldRecords
    .filter(
      (s) => !activeScaffoldIds.has(s.id) && !getInspectionBlockReason(s.status),
    )
    .map((s) => ({
      id: s.id,
      code: s.code,
      location: s.location,
      area: s.area,
      companyId: s.companyId,
      mountingCompanyId: s.mountingCompanyId ?? null,
      company: s.company,
      type: s.type,
      status: s.status,
      responsible: s.responsible,
      responsibleUserId: s.responsibleUserId ?? null,
      height: s.height,
      width: s.width,
      length: s.length,
      max_load: s.max_load,
      validity_date: s.validity_date?.toISOString() ?? null,
      lastInspectionDate: s.inspections[0]?.date.toISOString() ?? null,
      lastInspectionResult: s.inspections[0]?.result ?? null,
    }));
  const signaturePolicies = signaturePolicyRecords.map((policy) => ({
    id: policy.id,
    name: policy.name,
    company: policy.company,
    area: policy.area,
    scaffold_type: policy.scaffold_type,
    is_default: policy.is_default,
    requirements: policy.requirements.map((requirement) => ({
      id: requirement.id,
      role_code: requirement.role_code,
      label: requirement.label,
      min_count: requirement.min_count,
      is_required: requirement.is_required,
      sort_order: requirement.sort_order,
      role: {
        code: requirement.role.code,
        name: requirement.role.name,
      },
    })),
  }));
  const signerOptions = signerRecords.map((signer) => ({
    id: signer.id,
    name: signer.name,
    email: signer.email,
    companyId: signer.companyId,
    companyName: signer.companyName,
    legacyCompanyName: signer.legacyCompanyName,
    department: signer.department,
    position: signer.position,
    roles: signer.roles,
  }));
  return (
    <Suspense>
      <NovaInspecaoForm
        scaffolds={scaffolds}
        signaturePolicies={signaturePolicies}
        signerOptions={signerOptions}
        currentUser={{
          id: profile.id,
          name: profile.name,
          email: profile.email,
          companyId: profile.companyId,
          companyName: profile.companyName,
          workspaceName: profile.workspaceName,
          roleCodes: profile.roleCodes,
          roleName: profile.roleNames[0] ?? humanizeCode(profile.roleCodes[0]),
          position: profile.position ?? profile.department ?? "",
        }}
      />
    </Suspense>
  );
}
