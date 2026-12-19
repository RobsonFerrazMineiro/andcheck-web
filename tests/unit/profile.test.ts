import { describe, expect, it } from "vitest";

import {
  describeAccessDevice,
  getInitials,
  readPassword,
  validatePasswordChange,
} from "@/lib/profile";

const valid = {
  currentPassword: "antiga123",
  newPassword: "nova12345",
  confirmPassword: "nova12345",
};

describe("validatePasswordChange", () => {
  it("aceita uma troca válida", () => {
    expect(validatePasswordChange(valid)).toBeNull();
  });

  it("aponta o campo da senha atual quando está vazia", () => {
    expect(validatePasswordChange({ ...valid, currentPassword: "" })?.field).toBe(
      "currentPassword",
    );
  });

  it("exige 8 caracteres", () => {
    const error = validatePasswordChange({
      ...valid,
      newPassword: "abc123",
      confirmPassword: "abc123",
    });
    expect(error).toEqual({
      field: "newPassword",
      message: "A nova senha deve ter pelo menos 8 caracteres.",
    });
  });

  it("exige letras e números, aceitando letras acentuadas", () => {
    expect(
      validatePasswordChange({ ...valid, newPassword: "12345678", confirmPassword: "12345678" })
        ?.field,
    ).toBe("newPassword");
    expect(
      validatePasswordChange({ ...valid, newPassword: "abcdefgh", confirmPassword: "abcdefgh" })
        ?.field,
    ).toBe("newPassword");
    expect(
      validatePasswordChange({ ...valid, newPassword: "çãéíõú12", confirmPassword: "çãéíõú12" }),
    ).toBeNull();
  });

  it("aponta a confirmação quando não confere", () => {
    expect(
      validatePasswordChange({ ...valid, confirmPassword: "outra1234" })?.field,
    ).toBe("confirmPassword");
  });

  it("recusa nova senha igual à atual", () => {
    expect(
      validatePasswordChange({
        currentPassword: "mesma1234",
        newPassword: "mesma1234",
        confirmPassword: "mesma1234",
      })?.message,
    ).toBe("A nova senha deve ser diferente da atual.");
  });

  it("recusa senhas maiores que 256 caracteres", () => {
    const longa = `a1${"x".repeat(300)}`;
    expect(
      validatePasswordChange({ ...valid, newPassword: longa, confirmPassword: longa })?.field,
    ).toBe("newPassword");
  });
});

describe("readPassword", () => {
  it("não corta espaços, como o login", () => {
    expect(readPassword(" senha 123 ")).toBe(" senha 123 ");
  });

  it("devolve vazio para campo ausente ou arquivo", () => {
    expect(readPassword(null)).toBe("");
    expect(readPassword(new File([], "x"))).toBe("");
  });
});

describe("getInitials", () => {
  it("usa a primeira letra do primeiro e do último nome", () => {
    expect(getInitials("Robson Ferraz Mineiro")).toBe("RM");
    expect(getInitials("  ana  ")).toBe("A");
    expect(getInitials("")).toBe("?");
  });
});

describe("describeAccessDevice", () => {
  it("monta navegador, sistema e tipo de aparelho", () => {
    expect(
      describeAccessDevice({ browserName: "Chrome", osName: "Windows", deviceType: "Desktop" }),
    ).toBe("Chrome no Windows (Computador)");
    expect(
      describeAccessDevice({ browserName: "Safari", osName: "iOS", deviceType: "Mobile" }),
    ).toBe("Safari no iOS (Celular)");
  });

  it("ignora 'Outro' e valores vazios", () => {
    expect(
      describeAccessDevice({ browserName: "Outro", osName: "Android", deviceType: "Mobile" }),
    ).toBe("Android (Celular)");
    expect(describeAccessDevice({})).toBeNull();
  });
});
