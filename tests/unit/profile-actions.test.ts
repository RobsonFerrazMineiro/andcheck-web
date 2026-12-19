import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  tokenUpdateMany: vi.fn(),
  transaction: vi.fn(),
  audit: vi.fn(),
  locked: vi.fn(),
  recordFailed: vi.fn(),
  sessionUpdate: vi.fn(),
}));

vi.mock("@/lib/authz", () => ({ getCurrentUserAccess: mocks.access }));
vi.mock("@/auth", () => ({ auth: mocks.sessionUpdate }));
vi.mock("@/lib/login-attempts", () => ({
  isLoginLocked: mocks.locked,
  recordFailedLogin: mocks.recordFailed,
}));
vi.mock("@/lib/audit-context", () => ({
  resolveAuditRequestContext: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.findUnique, update: mocks.update },
    passwordResetToken: { updateMany: mocks.tokenUpdateMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/audit", () => ({
  AuditAction: { USER_PASSWORD_CHANGED: "USER_PASSWORD_CHANGED", LOGIN: "LOGIN" },
  AuditEntityType: { USER: "USER" },
  createAuditLog: mocks.audit,
}));

import { changeMyPassword } from "@/lib/actions/profile-actions";

const idle = { status: "idle" as const, message: "" };

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("changeMyPassword", () => {
  let hash: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    hash ??= await bcrypt.hash(" antiga123", 4);
    mocks.access.mockResolvedValue({ userId: "u1" });
    mocks.findUnique.mockResolvedValue({
      id: "u1",
      name: "Ana",
      email: "ana@x.com",
      password_hash: hash,
      companyId: "c1",
      workspaceId: "w1",
      is_active: true,
    });
    mocks.update.mockImplementation((args) => ({ op: "user.update", args }));
    mocks.tokenUpdateMany.mockImplementation((args) => ({ op: "tokens", args }));
    mocks.transaction.mockResolvedValue([]);
    mocks.audit.mockResolvedValue({});
    mocks.locked.mockResolvedValue(false);
    mocks.recordFailed.mockResolvedValue(undefined);
    mocks.sessionUpdate.mockResolvedValue({ sessionKey: "sessao-atual" });
  });

  it("pede login de novo sem sessão", async () => {
    mocks.access.mockResolvedValue(null);
    const result = await changeMyPassword(idle, form({}));
    expect(result.status).toBe("error");
    expect(result.message).toBe("Sessão expirada. Entre novamente.");
  });

  it("devolve o campo com erro de validação, sem tocar no banco", async () => {
    const result = await changeMyPassword(
      idle,
      form({ currentPassword: " antiga123", newPassword: "curta1", confirmPassword: "curta1" }),
    );
    expect(result).toMatchObject({ status: "error", field: "newPassword" });
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("marca a senha atual quando está errada", async () => {
    const result = await changeMyPassword(
      idle,
      form({ currentPassword: "errada123", newPassword: "nova12345", confirmPassword: "nova12345" }),
    );
    expect(result).toMatchObject({ status: "error", field: "currentPassword" });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.recordFailed).toHaveBeenCalledOnce();
  });

  it("bloqueia depois de muitas senhas erradas, sem comparar a senha", async () => {
    mocks.locked.mockResolvedValue(true);
    const result = await changeMyPassword(
      idle,
      form({ currentPassword: " antiga123", newPassword: "nova12345", confirmPassword: "nova12345" }),
    );
    expect(result).toMatchObject({ status: "error", field: "currentPassword" });
    expect(result.message).toMatch(/15 minutos/);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("compara a senha atual sem cortar espaços e grava a nova como digitada", async () => {
    const result = await changeMyPassword(
      idle,
      form({ currentPassword: " antiga123", newPassword: " nova12345 ", confirmPassword: " nova12345 " }),
    );
    expect(result.status).toBe("success");
    const data = mocks.update.mock.calls[0][0].data;
    await expect(bcrypt.compare(" nova12345 ", data.password_hash)).resolves.toBe(true);
    expect(mocks.audit).toHaveBeenCalledOnce();
  });

  it("libera a conta, derruba as outras sessões e mantém esta", async () => {
    await changeMyPassword(
      idle,
      form({ currentPassword: " antiga123", newPassword: "nova12345", confirmPassword: "nova12345" }),
    );
    const data = mocks.update.mock.calls[0][0].data;
    expect(data.must_change_password).toBe(false);
    expect(data.password_changed_at).toBeInstanceOf(Date);
    expect(mocks.tokenUpdateMany.mock.calls[0][0].where).toEqual({ userId: "u1", used_at: null });
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(data.password_changed_session).toBe("sessao-atual");
  });
});
