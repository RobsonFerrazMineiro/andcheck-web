import { describe, expect, it } from "vitest";

import {
  createResetToken,
  generateTemporaryPassword,
  hashResetToken,
  isSessionRevoked,
} from "@/lib/password-security";
import { validateNewPassword } from "@/lib/profile";

describe("generateTemporaryPassword", () => {
  it("gera 12 caracteres, com letras e números, aceitos pela regra de senha", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i += 1) {
      const password = generateTemporaryPassword();
      expect(password).toHaveLength(12);
      expect(password).toMatch(/[a-zA-Z]/);
      expect(password).toMatch(/\d/);
      expect(password).not.toMatch(/[0O1lI]/);
      expect(
        validateNewPassword({ newPassword: password, confirmPassword: password }),
      ).toBeNull();
      seen.add(password);
    }
    expect(seen.size).toBe(300);
  });
});

describe("isSessionRevoked", () => {
  const changedAt = new Date("2026-12-19T12:00:00Z");
  const user = (changed: Date | null, session: string | null = null) => ({
    password_changed_at: changed,
    password_changed_session: session,
  });

  it("não derruba ninguém se a senha nunca foi trocada", () => {
    expect(isSessionRevoked({}, user(null))).toBe(false);
    expect(isSessionRevoked({ loginAt: 1 }, user(null))).toBe(false);
  });

  it("derruba sessões de antes da troca e as antigas sem hora de login", () => {
    expect(isSessionRevoked({ loginAt: changedAt.getTime() - 1 }, user(changedAt))).toBe(true);
    expect(isSessionRevoked({}, user(changedAt))).toBe(true);
  });

  it("mantém a sessão que fez a troca", () => {
    expect(
      isSessionRevoked({ loginAt: 1, sessionKey: "s1" }, user(changedAt, "s1")),
    ).toBe(false);
    expect(
      isSessionRevoked({ loginAt: 1, sessionKey: "s2" }, user(changedAt, "s1")),
    ).toBe(true);
  });

  it("mantém sessões feitas depois da troca", () => {
    expect(isSessionRevoked({ loginAt: changedAt.getTime() }, user(changedAt))).toBe(false);
    expect(isSessionRevoked({ loginAt: changedAt.getTime() + 5_000 }, user(changedAt))).toBe(false);
  });
});

describe("tokens de redefinição", () => {
  it("guarda só o hash e cada token é diferente", () => {
    const a = createResetToken();
    const b = createResetToken();
    expect(a.token).not.toBe(b.token);
    expect(a.tokenHash).toBe(hashResetToken(a.token));
    expect(a.tokenHash).not.toContain(a.token);
    expect(a.token.length).toBeGreaterThanOrEqual(43);
  });
});
