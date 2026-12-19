"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";

import { AuditAction, AuditEntityType, createAuditLog } from "@/lib/audit";
import { requiredEmail } from "@/lib/input-validation";
import { sendEmail } from "@/lib/notifications/email";
import { buildPasswordResetEmail } from "@/lib/notifications/email-template";
import {
  createResetToken,
  hashResetToken,
  PASSWORD_RESET_MAX_PER_HOUR,
  PASSWORD_RESET_TTL_MS,
} from "@/lib/password-security";
import { prisma } from "@/lib/prisma";
import {
  readPassword,
  validateNewPassword,
  type PasswordField,
} from "@/lib/profile";
import { sanitizeForLog } from "@/lib/safe-log";

export type PasswordResetRequestState = {
  status: "idle" | "sent" | "error";
  message: string;
};

export type PasswordResetState = {
  status: "idle" | "error";
  message: string;
  field?: PasswordField;
};

// A mesma resposta para e-mail cadastrado ou não, para ninguém usar esta
// tela para descobrir quem tem conta.
const GENERIC_SENT_MESSAGE =
  "Se este e-mail estiver cadastrado e ativo, você vai receber um link para criar uma senha nova. Confira também a caixa de spam.";

function appBaseUrl() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  try {
    return new URL(raw).toString();
  } catch {
    return "http://localhost:3000";
  }
}

export async function requestPasswordReset(
  _state: PasswordResetRequestState,
  formData: FormData,
): Promise<PasswordResetRequestState> {
  let email: string;
  try {
    email = requiredEmail(formData.get("email"));
  } catch {
    return { status: "error", message: "Informe um e-mail válido." };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        is_active: true,
        companyId: true,
        workspaceId: true,
      },
    });
    if (!user || !user.is_active) {
      return { status: "sent", message: GENERIC_SENT_MESSAGE };
    }

    const recentRequests = await prisma.passwordResetToken.count({
      where: {
        userId: user.id,
        created_at: { gte: new Date(Date.now() - 60 * 60 * 1_000) },
      },
    });
    if (recentRequests >= PASSWORD_RESET_MAX_PER_HOUR) {
      return { status: "sent", message: GENERIC_SENT_MESSAGE };
    }

    const { token, tokenHash } = createResetToken();
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    const resetUrl = new URL("/redefinir-senha", appBaseUrl());
    resetUrl.searchParams.set("token", token);
    const message = buildPasswordResetEmail({
      recipientName: user.name,
      resetUrl: resetUrl.toString(),
      expiresInMinutes: Math.round(PASSWORD_RESET_TTL_MS / 60_000),
      appBaseUrl: appBaseUrl(),
    });
    const result = await sendEmail({ to: user.email, ...message });
    if (!result.success) {
      console.error(
        "Falha ao enviar e-mail de redefinição de senha:",
        sanitizeForLog(result.error),
      );
    }

    await createAuditLog({
      entityType: AuditEntityType.USER,
      entityId: user.id,
      entityLabel: user.name,
      action: AuditAction.UPDATE,
      description: `Pedido de redefinição de senha para ${user.email}`,
      newValue: { passwordResetRequested: true, emailSent: result.success },
      companyId: user.companyId,
      workspaceId: user.workspaceId,
    }).catch(() => undefined);
  } catch (error) {
    console.error("Falha no pedido de redefinição de senha:", sanitizeForLog(error));
  }

  return { status: "sent", message: GENERIC_SENT_MESSAGE };
}

/** Confere o link sem gastá-lo, para a tela já avisar se expirou. */
export async function checkPasswordResetToken(token: string) {
  if (!token || token.length > 200) return false;
  const record = await prisma.passwordResetToken.findUnique({
    where: { token_hash: hashResetToken(token) },
    select: { used_at: true, expires_at: true, user: { select: { is_active: true } } },
  });
  return Boolean(
    record &&
      !record.used_at &&
      record.expires_at.getTime() > Date.now() &&
      record.user.is_active,
  );
}

const INVALID_LINK_MESSAGE =
  "Este link expirou ou já foi usado. Peça um novo em \"Esqueci minha senha\".";

export async function resetPasswordWithToken(
  _state: PasswordResetState,
  formData: FormData,
): Promise<PasswordResetState> {
  const token = String(formData.get("token") ?? "");
  const newPassword = readPassword(formData.get("newPassword"));
  const confirmPassword = readPassword(formData.get("confirmPassword"));

  if (!token || token.length > 200) {
    return { status: "error", message: INVALID_LINK_MESSAGE };
  }

  const validationError = validateNewPassword({ newPassword, confirmPassword });
  if (validationError) {
    return { status: "error", ...validationError };
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { token_hash: hashResetToken(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          is_active: true,
          companyId: true,
          workspaceId: true,
        },
      },
    },
  });
  if (
    !record ||
    record.used_at ||
    record.expires_at.getTime() <= Date.now() ||
    !record.user.is_active
  ) {
    return { status: "error", message: INVALID_LINK_MESSAGE };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const changedAt = new Date();
  // Marca o link como usado só se ninguém o usou no meio do caminho.
  const claimed = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, used_at: null },
    data: { used_at: changedAt },
  });
  if (claimed.count === 0) {
    return { status: "error", message: INVALID_LINK_MESSAGE };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.user.id },
      data: {
        password_hash: passwordHash,
        must_change_password: false,
        password_changed_at: changedAt,
        password_changed_session: null,
      },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: record.user.id, used_at: null },
      data: { used_at: changedAt },
    }),
  ]);

  await createAuditLog({
    entityType: AuditEntityType.USER,
    entityId: record.user.id,
    entityLabel: record.user.name,
    action: AuditAction.USER_PASSWORD_CHANGED,
    description: `Usuário ${record.user.name} redefiniu a senha pelo link do e-mail`,
    newValue: { email: record.user.email, viaResetLink: true },
    companyId: record.user.companyId,
    workspaceId: record.user.workspaceId,
  }).catch(() => undefined);

  redirect("/login?senha=redefinida");
}
