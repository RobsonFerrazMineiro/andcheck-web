"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  getCurrentUserAccess,
  requireAnyPermission,
  requirePermission,
  requireRole,
} from "@/lib/authz";
import {
  AuditAction,
  AuditEntityType,
  createAuditLog,
  logScaffoldStatusConsultation,
} from "@/lib/audit";
import { generateNextScaffoldTag } from "@/lib/scaffold-code";
import {
  getDismantleBlockReason,
  withEffectiveScaffoldStatus,
} from "@/lib/scaffold-status";
import {
  assertRecordInDataScope,
  dataScopeWhere,
  getDataScope,
  getOwnedCreationContext,
} from "@/lib/data-scope";
import {
  enumValue,
  optionalNumber,
  optionalText,
  requiredId,
  requiredNumber,
  requiredText,
} from "@/lib/input-validation";
import { humanizeCode } from "@/lib/human-readable";
import { createNotification } from "@/lib/notifications/service";
import {
  ScaffoldStatus,
  ScaffoldType,
  type NotificationChannel,
  type NotificationSeverity,
  type NotificationType,
} from "@prisma/client";

const SCAFFOLD_TYPES = Object.values(ScaffoldType);
const SCAFFOLD_STATUSES = Object.values(ScaffoldStatus);
const SCAFFOLD_CREATE_DIAGNOSTICS_ENABLED =
  process.env.NODE_ENV === "development" ||
  process.env.SCAFFOLD_CREATE_DIAGNOSTICS === "true" ||
  process.env.RELEASE_FLOW_DIAGNOSTICS === "true";

function createScaffoldFlowTimer() {
  const startedAt = performance.now();
  let previousAt = startedAt;
  const marks: string[] = [];

  return {
    mark(label: string, detail?: Record<string, unknown>) {
      if (!SCAFFOLD_CREATE_DIAGNOSTICS_ENABLED) return;
      const now = performance.now();
      const stepMs = Math.round(now - previousAt);
      const totalMs = Math.round(now - startedAt);
      previousAt = now;
      const detailLabel = detail ? ` ${JSON.stringify(detail)}` : "";
      marks.push(`${label}: ${stepMs}ms total=${totalMs}ms${detailLabel}`);
    },
    finish(detail?: Record<string, unknown>) {
      if (!SCAFFOLD_CREATE_DIAGNOSTICS_ENABLED) return;
      const totalMs = Math.round(performance.now() - startedAt);
      const detailLabel = detail ? ` ${JSON.stringify(detail)}` : "";
      console.info(
        `[scaffold-create-flow] total=${totalMs}ms${detailLabel}\n` +
          marks
            .map((mark) => `[scaffold-create-flow] ${mark}`)
            .join("\n"),
      );
    },
  };
}

function parseScaffoldInput(data: {
  type: ScaffoldType;
  location: string;
  area: string;
  height: number;
  width?: number;
  length?: number;
  max_load?: number;
  responsible: string;
  company?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  location_description?: string;
}) {
  return {
    type: enumValue(data.type, SCAFFOLD_TYPES, "Tipo do andaime"),
    location: requiredText(data.location, "Localizacao", 180),
    area: requiredText(data.area, "Area", 120),
    height: requiredNumber(data.height, "Altura", { min: 0.1, max: 200 }),
    width: optionalNumber(data.width, "Largura", { min: 0, max: 200 }) ?? undefined,
    length:
      optionalNumber(data.length, "Comprimento", { min: 0, max: 500 }) ??
      undefined,
    max_load:
      optionalNumber(data.max_load, "Carga máxima", { min: 0, max: 100000 }) ??
      undefined,
    responsible: requiredText(data.responsible, "Responsável técnico", 140),
    company: optionalText(data.company, "Empresa montadora", 160) ?? undefined,
    notes: optionalText(data.notes, "Observações", 1000) ?? undefined,
    latitude: optionalNumber(data.latitude, "Latitude", { min: -90, max: 90 }) ?? undefined,
    longitude: optionalNumber(data.longitude, "Longitude", { min: -180, max: 180 }) ?? undefined,
    location_description:
      optionalText(data.location_description, "Descrição da localização", 240) ??
      undefined,
  };
}

// ── Listar todos ──────────────────────────────────────────────────────────────
async function resolveScaffoldReferenceFields(
  input: ReturnType<typeof parseScaffoldInput>,
  ids: {
    areaId?: string;
    mountingCompanyId?: string;
    responsibleUserId?: string;
  },
  workspaceId: string,
) {
  const [area, mountingCompanyLink, responsibleUser] = await Promise.all([
    ids.areaId
      ? prisma.operationalArea.findFirst({
          where: { id: ids.areaId, workspaceId, isActive: true },
          select: { id: true, name: true },
        })
      : null,
    ids.mountingCompanyId
      ? prisma.companyWorkspace.findFirst({
          where: {
            workspaceId,
            companyId: ids.mountingCompanyId,
            role: "SCAFFOLD_COMPANY",
            active: true,
            company: { active: true, type: "SCAFFOLD_COMPANY" },
          },
          select: { company: { select: { id: true, name: true } } },
        })
      : null,
    ids.responsibleUserId
      ? prisma.user.findFirst({
          where: {
            id: ids.responsibleUserId,
            workspaceId,
            is_active: true,
            roles: {
              some: {
                role: {
                  code: { in: ["ENCARREGADO", "SUPERVISOR_ENCARREGADO"] },
                },
              },
            },
          },
          select: { id: true, name: true, companyId: true },
        })
      : null,
  ]);

  if (ids.areaId && !area) {
    throw new Error("Area operacional invalida ou inativa para este workspace.");
  }
  if (ids.mountingCompanyId && !mountingCompanyLink) {
    throw new Error("Empresa montadora invalida para este workspace.");
  }
  if (ids.responsibleUserId && !responsibleUser) {
    throw new Error("Responsavel tecnico invalido para este workspace.");
  }
  if (
    mountingCompanyLink &&
    responsibleUser &&
    responsibleUser.companyId !== mountingCompanyLink.company.id
  ) {
    throw new Error("Responsável técnico deve ser da empresa montadora escolhida.");
  }

  return {
    ...input,
    area: area?.name ?? input.area,
    areaId: area?.id ?? null,
    company: mountingCompanyLink?.company.name ?? input.company,
    mountingCompanyId: mountingCompanyLink?.company.id ?? null,
    responsible: responsibleUser?.name ?? input.responsible,
    responsibleUserId: responsibleUser?.id ?? null,
  };
}

export async function getScaffolds() {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();

  const scaffolds = await prisma.scaffold.findMany({
    where: {
      ...dataScopeWhere(scope),
      status: { not: "desmontado" },
    },
    orderBy: { code: "asc" },
    include: {
      tenantCompany: { select: { id: true, name: true } },
      _count: { select: { inspections: true } },
      inspections: {
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true, result: true },
      },
    },
  });
  const now = new Date();
  return scaffolds.map((scaffold) => withEffectiveScaffoldStatus(scaffold, now));
}

export async function getScaffoldMapData() {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();

  return prisma.scaffold.findMany({
    where: {
      ...dataScopeWhere(scope),
      status: { not: "desmontado" },
    },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      location: true,
      area: true,
      status: true,
      responsible: true,
      companyId: true,
      location_description: true,
      validity_date: true,
      latitude: true,
      longitude: true,
      tenantCompany: { select: { name: true } },
      inspections: {
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true, result: true },
      },
    },
  });
}

export async function getScaffoldArchive() {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();

  // FUTURO:
  //
  // Quando Scaffold.status === DESMONTADO
  // exibir automaticamente no Acervo de Andaimes.
  //
  // Nesta sprint a tela permanece preparada
  // aguardando integração.
  return prisma.scaffold.findMany({
    where: { status: "desmontado", ...dataScopeWhere(scope) },
    orderBy: [{ dismantled_at: "desc" }, { code: "asc" }],
    include: {
      tenantCompany: { select: { id: true, name: true } },
      workspace: { select: { id: true, name: true } },
      inspections: {
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true, result: true },
      },
      _count: { select: { documents: true, nonConformities: true } },
    },
  });
}

// ── Buscar por ID ─────────────────────────────────────────────────────────────
export async function getScaffoldById(id: string) {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();

  const scaffold = await prisma.scaffold.findFirst({
    where: { id, ...dataScopeWhere(scope) },
    include: {
      inspections: {
        orderBy: { date: "desc" },
        select: {
          id: true,
          date: true,
          inspector_name: true,
          result: true,
          validity_days: true,
        },
      },
      nonConformities: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: {
            select: {
              id: true,
              name: true,
              company: true,
            },
          },
        },
      },
    },
  });
  return scaffold ? withEffectiveScaffoldStatus(scaffold) : null;
}

export async function getArchivedScaffoldByTag(tag: string) {
  await requireAnyPermission(["read.all", "read.own_company"]);
  const scope = await getDataScope();

  const scaffold = await prisma.scaffold.findFirst({
    where: {
      OR: [{ tag }, { code: tag }, { id: tag }],
      ...dataScopeWhere(scope),
    },
    include: {
      tenantCompany: { select: { id: true, name: true } },
      workspace: { select: { id: true, name: true } },
      documents: {
        orderBy: { created_at: "desc" },
        select: {
          id: true,
          type: true,
          title: true,
          file_name: true,
          file_size: true,
          mime_type: true,
          uploaded_by: true,
          expires_at: true,
          observation: true,
          created_at: true,
        },
      },
      inspections: {
        orderBy: { date: "desc" },
        select: {
          id: true,
          date: true,
          inspector_name: true,
          result: true,
          validity_days: true,
          notes: true,
        },
      },
      nonConformities: {
        orderBy: { createdAt: "desc" },
        include: {
          responsibleUser: {
            select: { id: true, name: true, company: true },
          },
          _count: { select: { evidences: true, history: true } },
        },
      },
    },
  });

  if (!scaffold) return null;

  const relatedAuditTargets = [
    { entityType: "SCAFFOLD" as const, entityId: scaffold.id },
    { entityType: "QR_CODE" as const, entityId: scaffold.id },
    ...scaffold.inspections.map((inspection) => ({
      entityType: "INSPECTION" as const,
      entityId: inspection.id,
    })),
    ...scaffold.nonConformities.map((nonConformity) => ({
      entityType: "NON_CONFORMITY" as const,
      entityId: nonConformity.id,
    })),
    ...scaffold.documents.map((document) => ({
      entityType: "DOCUMENT" as const,
      entityId: document.id,
    })),
  ];

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      OR: relatedAuditTargets,
      ...dataScopeWhere(scope),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      entityType: true,
      action: true,
      description: true,
      userName: true,
      oldValue: true,
      newValue: true,
      createdAt: true,
    },
  });

  return { scaffold, auditLogs };
}

// ── Buscar por tag (QR) ───────────────────────────────────────────────────────
export async function getScaffoldByTag(tag: string) {
  const lookupTag = requiredId(tag, "Tag do andaime");
  const scaffold = await prisma.scaffold.findFirst({
    where: { OR: [{ tag: lookupTag }, { code: lookupTag }, { id: lookupTag }] },
    select: {
      id: true,
      code: true,
      tag: true,
      type: true,
      status: true,
      location: true,
      responsible: true,
      company: true,
      validity_date: true,
      inspections: {
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true, result: true, inspector_name: true },
      },
    },
  });
  if (!scaffold) return null;
  const effectiveScaffold = withEffectiveScaffoldStatus(scaffold);
  await logScaffoldStatusConsultation(effectiveScaffold);
  return effectiveScaffold;
}

const OPERATIONAL_AUTO_COMPANY_ROLES = new Set([
  "PLANEJAMENTO",
  "SUPERVISOR",
  "ENCARREGADO",
  "SUPERVISOR_ENCARREGADO",
  "MONTADOR_LIDER",
]);

export async function getNewScaffoldFormContext() {
  await requirePermission("scaffolds.create");
  const [scope, access] = await Promise.all([
    getDataScope(),
    getCurrentUserAccess(),
  ]);
  const creationContext = getOwnedCreationContext(scope);

  const [workspace, operationalAreas, mountingCompanyLinks, responsibles] =
    await Promise.all([
      prisma.workspace.findUnique({
        where: { id: creationContext.workspaceId },
        select: { id: true, name: true, code: true },
      }),
      prisma.operationalArea.findMany({
        where: { workspaceId: creationContext.workspaceId, isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, code: true },
      }),
      prisma.companyWorkspace.findMany({
        where: {
          workspaceId: creationContext.workspaceId,
          role: "SCAFFOLD_COMPANY",
          active: true,
          company: { active: true, type: "SCAFFOLD_COMPANY" },
        },
        orderBy: { company: { name: "asc" } },
        select: {
          company: { select: { id: true, name: true, code: true } },
        },
      }),
      prisma.user.findMany({
        where: {
          workspaceId: creationContext.workspaceId,
          is_active: true,
          roles: {
            some: {
              role: {
                code: { in: ["ENCARREGADO", "SUPERVISOR_ENCARREGADO"] },
              },
            },
          },
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          companyId: true,
          tenantCompany: { select: { name: true } },
        },
      }),
    ]);

  const mountingCompanies = mountingCompanyLinks.map((link) => link.company);
  const canAutoSelectCompany = Boolean(
    access?.roleCodes.some((roleCode) =>
      OPERATIONAL_AUTO_COMPANY_ROLES.has(roleCode),
    ),
  );
  const defaultMountingCompany =
    canAutoSelectCompany && access
      ? mountingCompanies.find((company) => company.id === access.companyId)
      : null;

  return {
    workspace,
    operationalAreas,
    mountingCompanies,
    responsibles,
    defaults: {
      areaId:
        operationalAreas.length === 1 ? operationalAreas[0]?.id ?? null : null,
      mountingCompanyId: defaultMountingCompany?.id ?? null,
      responsibleUserId:
        access && responsibles.some((user) => user.id === access.userId)
          ? access.userId
          : null,
    },
  };
}

// ── Criar ─────────────────────────────────────────────────────────────────────
export async function createScaffold(
  data: {
    type: ScaffoldType;
    location: string;
    area: string;
    areaId?: string;
    height: number;
    width?: number;
    length?: number;
    max_load?: number;
    responsible: string;
    responsibleUserId?: string;
    company?: string;
    mountingCompanyId?: string;
    notes?: string;
    latitude?: number;
    longitude?: number;
    location_description?: string;
  },
  attempt = 0,
): Promise<Awaited<ReturnType<typeof prisma.scaffold.create>>> {
  const timer = createScaffoldFlowTimer();
  await requirePermission("scaffolds.create");
  const scope = await getDataScope();
  timer.mark("01 RBAC");

  const input = parseScaffoldInput(data);
  timer.mark("02 Parse input");

  const requestedCompany = input.company?.trim();
  const selectedCompany =
    scope.isGlobal && requestedCompany
      ? await prisma.company.findFirst({
          where: {
            OR: [
              { id: requestedCompany },
              { name: { equals: requestedCompany, mode: "insensitive" } },
              {
                tradeName: {
                  equals: requestedCompany,
                  mode: "insensitive",
                },
              },
            ],
          },
          select: { id: true, name: true },
        })
      : null;
  timer.mark("03 Resolve selected company", {
    global: scope.isGlobal,
    selected: Boolean(selectedCompany),
  });

  const creationContext = scope.isGlobal
    ? {
        companyId: selectedCompany?.id ?? scope.actorCompanyId,
        workspaceId: scope.actorWorkspaceId,
      }
    : getOwnedCreationContext(scope);
  const resolvedInput = await resolveScaffoldReferenceFields(
    input,
    {
      areaId: data.areaId,
      mountingCompanyId: data.mountingCompanyId,
      responsibleUserId: data.responsibleUserId,
    },
    creationContext.workspaceId,
  );
  timer.mark("04 Resolve form references");

  const code = await generateNextScaffoldTag(attempt);
  timer.mark("05 Generate code", { code });

  try {
    const scaffold = await prisma.scaffold.create({
      data: {
        ...resolvedInput,
        ...creationContext,
        code,
        tag: code, // QR Code usa o mesmo código fixo e legível
        status: "em_montagem",
      },
    });
    timer.mark("06 Persist scaffold", { scaffoldId: scaffold.id });

    await createAuditLog({
      entityType: AuditEntityType.SCAFFOLD,
      entityId: scaffold.id,
      entityLabel: scaffold.code,
      action: AuditAction.CREATE,
      description: `Andaime ${scaffold.code} criado`,
      newValue: {
        code: scaffold.code,
        status: scaffold.status,
        type: scaffold.type,
        location: scaffold.location,
        area: scaffold.area,
        company: scaffold.company,
        latitude: scaffold.latitude,
        longitude: scaffold.longitude,
      },
      companyId: scaffold.companyId,
      workspaceId: scaffold.workspaceId,
    });
    timer.mark("07 Audit log");

    await createNotification({
      companyId: scaffold.companyId,
      workspaceId: scaffold.workspaceId,
      type: "SCAFFOLD_CREATED",
      severity: "INFO",
      title: `Andaime ${scaffold.code} criado`,
      message: `O andaime ${scaffold.code} foi criado e esta em montagem.`,
      entityType: "SCAFFOLD",
      entityId: scaffold.id,
      channels: ["INTERNAL", "EMAIL"],
      metadata: {
        entityLabel: scaffold.code,
        status: scaffold.status,
        area: scaffold.area,
      },
    });
    timer.mark("08 Notification");

    revalidatePath("/andaimes");
    revalidatePath("/dashboard");
    revalidatePath("/mapa");
    revalidatePath(`/andaimes/${scaffold.id}`);
    timer.mark("09 Revalidation", { paths: 4 });
    timer.finish({ scaffoldId: scaffold.id, code: scaffold.code });
    return scaffold;
  } catch (err: unknown) {
    // Conflito de unique constraint por concorrência → tenta novamente
    const isUniqueViolation =
      err instanceof Error && err.message.includes("Unique constraint");
    if (isUniqueViolation) {
      return createScaffold(data, attempt + 1);
    }
    throw err;
  }
}

export async function updateScaffold(
  id: string,
  data: {
    type: ScaffoldType;
    location: string;
    area: string;
    areaId?: string;
    height: number;
    width?: number;
    length?: number;
    max_load?: number;
    responsible: string;
    responsibleUserId?: string;
    company?: string;
    mountingCompanyId?: string;
    notes?: string;
    latitude?: number;
    longitude?: number;
    location_description?: string;
  },
) {
  await requirePermission("scaffolds.update");
  const scope = await getDataScope();
  const scaffoldId = requiredId(id, "Andaime");
  const input = parseScaffoldInput(data);
  const oldScaffold = await prisma.scaffold.findUnique({
    where: { id: scaffoldId },
  });
  assertRecordInDataScope(scope, oldScaffold);
  if (!oldScaffold) throw new Error("Andaime não encontrado.");
  const resolvedInput = await resolveScaffoldReferenceFields(
    input,
    {
      areaId: data.areaId,
      mountingCompanyId: data.mountingCompanyId,
      responsibleUserId: data.responsibleUserId,
    },
    oldScaffold.workspaceId,
  );

  const scaffold = await prisma.scaffold.update({
    where: { id: scaffoldId },
    data: resolvedInput,
  });

  await createAuditLog({
    entityType: AuditEntityType.SCAFFOLD,
    entityId: scaffold.id,
    entityLabel: scaffold.code,
    action: AuditAction.UPDATE,
    description: `Dados do andaime ${scaffold.code} atualizados`,
    oldValue: oldScaffold
      ? {
          type: oldScaffold.type,
          location: oldScaffold.location,
          area: oldScaffold.area,
          height: oldScaffold.height,
          width: oldScaffold.width,
          length: oldScaffold.length,
          max_load: oldScaffold.max_load,
          responsible: oldScaffold.responsible,
          company: oldScaffold.company,
          notes: oldScaffold.notes,
          latitude: oldScaffold.latitude,
          longitude: oldScaffold.longitude,
          location_description: oldScaffold.location_description,
        }
      : undefined,
    newValue: input,
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
  });

  revalidatePath("/andaimes");
  revalidatePath("/dashboard");
  revalidatePath("/mapa");
  revalidatePath(`/andaimes/${scaffold.id}`);
  revalidatePath(`/andaimes/${scaffold.id}/editar`);
  return scaffold;
}

const STATUS_NOTIFICATION: Partial<
  Record<
    ScaffoldStatus,
    {
      type: NotificationType;
      severity: NotificationSeverity;
      label: string;
      channels: NotificationChannel[];
    }
  >
> = {
  liberado: {
    type: "SCAFFOLD_RELEASED",
    severity: "SUCCESS",
    label: "liberado",
    channels: ["INTERNAL", "EMAIL"],
  },
  reprovado: {
    type: "SCAFFOLD_REJECTED",
    severity: "WARNING",
    label: "reprovado",
    channels: ["INTERNAL", "EMAIL"],
  },
  interditado: {
    type: "SCAFFOLD_INTERDICTED",
    severity: "CRITICAL",
    label: "interditado",
    channels: ["INTERNAL", "EMAIL"],
  },
  desmontado: {
    type: "SCAFFOLD_DISASSEMBLED",
    severity: "INFO",
    label: "desmontado",
    channels: ["INTERNAL", "EMAIL"],
  },
};

// ── Atualizar status ──────────────────────────────────────────────────────────
export async function updateScaffoldStatus(id: string, status: ScaffoldStatus) {
  await requirePermission("scaffolds.update");
  const scope = await getDataScope();
  const scaffoldId = requiredId(id, "Andaime");
  const nextStatus = enumValue(status, SCAFFOLD_STATUSES, "Status do andaime");
  const oldScaffold = await prisma.scaffold.findUnique({ where: { id: scaffoldId } });
  assertRecordInDataScope(scope, oldScaffold);
  const scaffold = await prisma.scaffold.update({
    where: { id: scaffoldId },
    data: { status: nextStatus },
  });
  await createAuditLog({
    entityType: AuditEntityType.SCAFFOLD,
    entityId: scaffold.id,
    entityLabel: scaffold.code,
    action: AuditAction.STATUS_CHANGE,
    description: `Status do andaime ${scaffold.code} alterado de ${humanizeCode(oldScaffold?.status) || "-"} para ${humanizeCode(scaffold.status)}`,
    oldValue: { status: oldScaffold?.status ?? null },
    newValue: { status: scaffold.status },
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
  });
  const notification = STATUS_NOTIFICATION[nextStatus];
  if (notification) {
    await createNotification({
      companyId: scaffold.companyId,
      workspaceId: scaffold.workspaceId,
      type: notification.type,
      severity: notification.severity,
      title: `Andaime ${scaffold.code} ${notification.label}`,
      message: `O andaime ${scaffold.code} foi ${notification.label}.`,
      entityType: "SCAFFOLD",
      entityId: scaffold.id,
      channels: notification.channels,
      metadata: {
        entityLabel: scaffold.code,
        status: scaffold.status,
        area: scaffold.area,
      },
    });
  }
  return scaffold;
}

// ── Concluir montagem → PENDENTE_LIBERACAO ────────────────────────────────────
export async function completeAssembly(id: string) {
  await requirePermission("scaffolds.complete_assembly");
  const scope = await getDataScope();
  const scaffoldId = requiredId(id, "Andaime");
  const oldScaffold = await prisma.scaffold.findUnique({ where: { id: scaffoldId } });
  assertRecordInDataScope(scope, oldScaffold);
  if (oldScaffold?.status !== "em_montagem") {
    throw new Error("Só é possível concluir a montagem de andaime em montagem.");
  }
  const scaffold = await prisma.scaffold.update({
    where: { id: scaffoldId },
    data: {
      status: "pendente_liberacao",
      assembly_completed_at: new Date(),
    },
  });
  await createAuditLog({
    entityType: AuditEntityType.SCAFFOLD,
    entityId: scaffold.id,
    entityLabel: scaffold.code,
    action: AuditAction.COMPLETE,
    description: `Montagem do andaime ${scaffold.code} concluida`,
    oldValue: { status: oldScaffold?.status ?? null },
    newValue: {
      status: scaffold.status,
      assembly_completed_at: scaffold.assembly_completed_at?.toISOString(),
    },
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
  });
  await createNotification({
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
    type: "INSPECTION_PENDING",
    severity: "WARNING",
    title: `Inspeção pendente: ${scaffold.code}`,
    message: `O andaime ${scaffold.code} concluiu montagem e aguarda inspeção para liberação.`,
    entityType: "SCAFFOLD",
    entityId: scaffold.id,
    channels: ["INTERNAL", "EMAIL"],
    metadata: {
      entityLabel: scaffold.code,
      status: scaffold.status,
      area: scaffold.area,
    },
  });
  return scaffold;
}

// ── Desmontar → DESMONTADO ────────────────────────────────────────────────────
const DISMANTLE_REASONS = new Set([
  "Finalizacao da atividade",
  "Encerramento de parada",
  "Solicitação da operação",
  "Substituicao do andaime",
  "Readequacao de projeto",
  "Condicao insegura",
  "Outros",
]);

export async function dismantleScaffold(
  id: string,
  input?: { reason?: string; reasonDescription?: string },
) {
  await requirePermission("scaffolds.dismantle");
  const scaffoldId = requiredId(id, "Andaime");
  const reason = optionalText(input?.reason, "Motivo da desmontagem", 80);
  const reasonDescription = optionalText(
    input?.reasonDescription,
    "Descrição do motivo",
    500,
  );
  if (!reason || !DISMANTLE_REASONS.has(reason)) {
    throw new Error("Motivo da desmontagem obrigatório.");
  }
  if (reason === "Outros" && !reasonDescription) {
    throw new Error("Descrição do motivo obrigatória.");
  }

  const scope = await getDataScope();
  const oldScaffold = await prisma.scaffold.findUnique({ where: { id: scaffoldId } });
  assertRecordInDataScope(scope, oldScaffold);
  const dismantleBlockReason = getDismantleBlockReason(oldScaffold?.status);
  if (dismantleBlockReason) {
    throw new Error(dismantleBlockReason);
  }
  const scaffold = await prisma.scaffold.update({
    where: { id: scaffoldId },
    data: {
      status: "desmontado",
      dismantled_at: new Date(),
    },
  });
  await createAuditLog({
    entityType: AuditEntityType.SCAFFOLD,
    entityId: scaffold.id,
    entityLabel: scaffold.code,
    action: AuditAction.STATUS_CHANGE,
    description: `Andaime ${scaffold.code} desmontado`,
    oldValue: { status: oldScaffold?.status ?? null },
    newValue: {
      status: scaffold.status,
      dismantled_at: scaffold.dismantled_at?.toISOString(),
      dismantleReason: reason,
      dismantleReasonDescription: reason === "Outros" ? reasonDescription : null,
    },
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
  });
  await createNotification({
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
    type: "SCAFFOLD_DISASSEMBLED",
    severity: "INFO",
    title: `Andaime ${scaffold.code} desmontado`,
    message: `O andaime ${scaffold.code} foi desmontado.`,
    entityType: "SCAFFOLD",
    entityId: scaffold.id,
    channels: ["INTERNAL", "EMAIL"],
    metadata: {
      entityLabel: scaffold.code,
      status: scaffold.status,
      area: scaffold.area,
      reason,
    },
  });
  return scaffold;
}

// ── Deletar ───────────────────────────────────────────────────────────────────
export async function deleteScaffold(id: string) {
  await requireRole("SUPER_ADMIN");
  const scaffoldId = requiredId(id, "Andaime");
  const oldScaffold = await prisma.scaffold.findUnique({ where: { id: scaffoldId } });
  const scaffold = await prisma.scaffold.delete({ where: { id: scaffoldId } });
  await createAuditLog({
    entityType: AuditEntityType.SCAFFOLD,
    entityId: scaffold.id,
    entityLabel: scaffold.code,
    action: AuditAction.DELETE,
    description: `Andaime ${scaffold.code} excluído`,
    oldValue: oldScaffold
      ? {
          code: oldScaffold.code,
          status: oldScaffold.status,
          type: oldScaffold.type,
          location: oldScaffold.location,
          area: oldScaffold.area,
          company: oldScaffold.company,
        }
      : undefined,
    companyId: scaffold.companyId,
    workspaceId: scaffold.workspaceId,
  });
  return scaffold;
}
