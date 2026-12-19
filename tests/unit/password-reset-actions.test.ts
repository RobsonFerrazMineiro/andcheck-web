import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFind: vi.fn(),
  userUpdate: vi.fn(),
  tokenCount: vi.fn(),
  tokenCreate: vi.fn(),
  tokenFind: vi.fn(),
  tokenUpdateMany: vi.fn(),
  transaction: vi.fn(),
  sendEmail: vi.fn(),
  audit: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.userFind, update: mocks.userUpdate },
    passwordResetToken: {
      count: mocks.tokenCount,
      create: mocks.tokenCreate,
      findUnique: mocks.tokenFind,
      updateMany: mocks.tokenUpdateMany,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/notifications/email", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/audit", () => ({
  AuditAction: { UPDATE: "UPDATE", USER_PASSWORD_CHANGED: "USER_PASSWORD_CHANGED" },
  AuditEntityType: { USER: "USER" },
  createAuditLog: mocks.audit,
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    mocks.redirect(url);
    throw new Error("NEXT_REDIRECT");
  },
}));

import {
  requestPasswordReset,
  resetPasswordWithToken,
} from "@/lib/actions/password-reset-actions";
import { hashResetToken } from "@/lib/password-security";

const user = {
  id: "u1",
  name: "Ana",
  email: "ana@x.com",
  is_active: true,
  companyId: "c1",
  workspaceId: "w1",
};

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("requestPasswordReset", () => {
  const idle = { status: "idle" as const, message: "" };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userFind.mockResolvedValue(user);
    mocks.tokenCount.mockResolvedValue(0);
    mocks.tokenCreate.mockResolvedValue({});
    mocks.sendEmail.mockResolvedValue({ success: true, provider: "mock" });
    mocks.audit.mockResolvedValue({});
  });

  it("recusa e-mail inválido", async () => {
    const result = await requestPasswordReset(idle, form({ email: "nao" }));
    expect(result.status).toBe("error");
  });

  it("manda o link e guarda só o hash do token", async () => {
    const result = await requestPasswordReset(idle, form({ email: "ANA@x.com" }));
    expect(result.status).toBe("sent");
    const email = mocks.sendEmail.mock.calls[0][0];
    expect(email.to).toBe("ana@x.com");
    const link = new URL(email.text.match(/https?:\/\/\S+/)[0]);
    expect(link.pathname).toBe("/redefinir-senha");
    const token = link.searchParams.get("token")!;
    const saved = mocks.tokenCreate.mock.calls[0][0].data;
    expect(saved.token_hash).toBe(hashResetToken(token));
    expect(saved.expires_at.getTime()).toBeGreaterThan(Date.now());
  });

  it("responde igual para e-mail desconhecido, sem enviar nada", async () => {
    mocks.userFind.mockResolvedValue(null);
    const unknown = await requestPasswordReset(idle, form({ email: "x@y.com" }));
    mocks.userFind.mockResolvedValue(user);
    const known = await requestPasswordReset(idle, form({ email: "ana@x.com" }));
    expect(unknown).toEqual(known);
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
  });

  it("não manda mais de 3 links por hora para a mesma conta", async () => {
    mocks.tokenCount.mockResolvedValue(3);
    const result = await requestPasswordReset(idle, form({ email: "ana@x.com" }));
    expect(result.status).toBe("sent");
    expect(mocks.tokenCreate).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});

describe("resetPasswordWithToken", () => {
  const idle = { status: "idle" as const, message: "" };
  const valid = { token: "tok", newPassword: "nova12345", confirmPassword: "nova12345" };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tokenFind.mockResolvedValue({
      id: "t1",
      used_at: null,
      expires_at: new Date(Date.now() + 60_000),
      user,
    });
    mocks.tokenUpdateMany.mockResolvedValue({ count: 1 });
    mocks.userUpdate.mockImplementation((args) => ({ args }));
    mocks.transaction.mockResolvedValue([]);
    mocks.audit.mockResolvedValue({});
  });

  it("valida a senha nova antes de tocar no link", async () => {
    const result = await resetPasswordWithToken(
      idle,
      form({ ...valid, confirmPassword: "outra1234" }),
    );
    expect(result).toMatchObject({ status: "error", field: "confirmPassword" });
    expect(mocks.tokenFind).not.toHaveBeenCalled();
  });

  it.each([
    ["expirado", { expires_at: new Date(Date.now() - 1) }],
    ["já usado", { used_at: new Date() }],
    ["de conta inativa", { user: { ...user, is_active: false } }],
  ])("recusa link %s", async (_label, patch) => {
    mocks.tokenFind.mockResolvedValue({
      id: "t1",
      used_at: null,
      expires_at: new Date(Date.now() + 60_000),
      user,
      ...patch,
    });
    const result = await resetPasswordWithToken(idle, form(valid));
    expect(result.status).toBe("error");
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("recusa quando outro pedido usou o link no meio do caminho", async () => {
    mocks.tokenUpdateMany.mockResolvedValue({ count: 0 });
    const result = await resetPasswordWithToken(idle, form(valid));
    expect(result.status).toBe("error");
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("troca a senha, derruba as sessões e manda para o login", async () => {
    await expect(resetPasswordWithToken(idle, form(valid))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(mocks.tokenFind.mock.calls[0][0].where.token_hash).toBe(hashResetToken("tok"));
    const data = mocks.userUpdate.mock.calls[0][0].data;
    await expect(bcrypt.compare("nova12345", data.password_hash)).resolves.toBe(true);
    expect(data.must_change_password).toBe(false);
    expect(data.password_changed_at).toBeInstanceOf(Date);
    expect(mocks.redirect).toHaveBeenCalledWith("/login?senha=redefinida");
  });
});
