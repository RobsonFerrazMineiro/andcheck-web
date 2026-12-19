import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  count: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { auditLog: { count: mocks.count, create: mocks.create } },
}));

import {
  isLoginLocked,
  LOGIN_MAX_FAILED_ATTEMPTS,
  recordFailedLogin,
} from "@/lib/login-attempts";

describe("bloqueio de login por conta", () => {
  beforeEach(() => vi.clearAllMocks());

  it("bloqueia a partir do limite de senhas erradas", async () => {
    mocks.count.mockResolvedValue(LOGIN_MAX_FAILED_ATTEMPTS);
    await expect(isLoginLocked("u1")).resolves.toBe(true);
  });

  it("libera abaixo do limite", async () => {
    mocks.count.mockResolvedValue(LOGIN_MAX_FAILED_ATTEMPTS - 1);
    await expect(isLoginLocked("u1")).resolves.toBe(false);
  });

  it("não bloqueia se a consulta falhar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.count.mockRejectedValue(new Error("db fora"));
    await expect(isLoginLocked("u1")).resolves.toBe(false);
  });

  it("conta só falhas recentes da conta", async () => {
    mocks.count.mockResolvedValue(0);
    await isLoginLocked("u1");
    const where = mocks.count.mock.calls[0][0].where;
    expect(where.entityId).toBe("u1");
    expect(where.newValue).toEqual({ path: ["failed"], equals: true });
    expect(where.createdAt.gte).toBeInstanceOf(Date);
  });

  it("grava a falha sem userId, para não virar último acesso", async () => {
    mocks.create.mockResolvedValue({});
    await recordFailedLogin(
      { id: "u1", email: "a@b.com", companyId: "c1", workspaceId: "w1" },
      { ipAddress: "1.2.3.4" },
    );
    const data = mocks.create.mock.calls[0][0].data;
    expect(data.userId).toBeNull();
    expect(data.newValue).toEqual({ failed: true });
    expect(data.companyId).toBe("c1");
  });
});
