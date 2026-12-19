"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

import { AuditAction, AuditEntityType, createAuditLog } from "@/lib/audit";
import { getCurrentUserAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import {
  readPassword,
  validatePasswordChange,
  type PasswordField,
} from "@/lib/profile";

export type PasswordChangeState = {
  status: "idle" | "success" | "error";
  message: string;
  field?: PasswordField;
};

const RECENT_ACCESS_LIMIT = 5;

export async function getMyProfile() {
  const access = await getCurrentUserAccess();
  if (!access) throw new Error("Usuário não autenticado.");

  const user = await prisma.user.findUnique({
    where: { id: access.userId },
    include: {
      tenantCompany: { select: { name: true } },
      workspace: { select: { name: true } },
      roles: {
        include: { role: true },
        orderBy: { assigned_at: "asc" },
      },
    },
  });
  if (!user || !user.is_active) throw new Error("Usuário não encontrado.");

  // Falhas de login são gravadas sem userId, então aqui só entram acessos
  // que deram certo. O mais recente costuma ser a própria sessão atual.
  const recentLogins = await prisma.auditLog.findMany({
    where: {
      userId: user.id,
      action: AuditAction.LOGIN,
    },
    orderBy: { createdAt: "desc" },
    take: RECENT_ACCESS_LIMIT,
    select: {
      createdAt: true,
      browserName: true,
      osName: true,
      deviceType: true,
    },
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    companyId: user.companyId,
    companyName: user.tenantCompany.name,
    workspaceName: user.workspace.name,
    roleCodes: user.roles.map((userRole) => userRole.role.code),
    roleNames: user.roles.map((userRole) => userRole.role.name),
    company: user.company,
    registration: user.registration,
    department: user.department,
    position: user.position,
    isActive: user.is_active,
    createdAt: user.created_at,
    recentAccesses: recentLogins,
  };
}

export async function changeMyPassword(
  _state: PasswordChangeState,
  formData: FormData,
): Promise<PasswordChangeState> {
  const access = await getCurrentUserAccess();
  if (!access) {
    return { status: "error", message: "Sessão expirada. Entre novamente." };
  }

  const currentPassword = readPassword(formData.get("currentPassword"));
  const newPassword = readPassword(formData.get("newPassword"));
  const confirmPassword = readPassword(formData.get("confirmPassword"));
  const validationError = validatePasswordChange({
    currentPassword,
    newPassword,
    confirmPassword,
  });
  if (validationError) {
    return { status: "error", ...validationError };
  }
  // O login recusa senhas maiores que 256 caracteres; evita comparar textos
  // enormes com o bcrypt.
  if (currentPassword.length > 256) {
    return {
      status: "error",
      field: "currentPassword",
      message: "Senha atual incorreta.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: access.userId },
    select: {
      id: true,
      name: true,
      email: true,
      password_hash: true,
      companyId: true,
      workspaceId: true,
      is_active: true,
    },
  });
  if (!user || !user.is_active) {
    return { status: "error", message: "Usuário não encontrado ou inativo." };
  }

  const currentPasswordMatches = await bcrypt.compare(
    currentPassword,
    user.password_hash,
  );
  if (!currentPasswordMatches) {
    return {
      status: "error",
      field: "currentPassword",
      message: "Senha atual incorreta.",
    };
  }

  const newPasswordMatchesCurrentHash = await bcrypt.compare(
    newPassword,
    user.password_hash,
  );
  if (newPasswordMatchesCurrentHash) {
    return {
      status: "error",
      field: "newPassword",
      message: "A nova senha deve ser diferente da atual.",
    };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { password_hash: passwordHash },
  });

  await createAuditLog({
    entityType: AuditEntityType.USER,
    entityId: user.id,
    entityLabel: user.name,
    action: AuditAction.USER_PASSWORD_CHANGED,
    description: `Usuário ${user.name} alterou a própria senha`,
    newValue: { email: user.email },
    companyId: user.companyId,
    workspaceId: user.workspaceId,
  });

  revalidatePath("/perfil");

  return { status: "success", message: "Senha alterada com sucesso." };
}
