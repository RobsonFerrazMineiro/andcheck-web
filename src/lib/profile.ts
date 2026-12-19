export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 256;
export const PASSWORD_RULE_TEXT =
  "Mínimo de 8 caracteres, com letras e números.";

export type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";

export type PasswordValidationError = {
  field: PasswordField;
  message: string;
};

export type PasswordChangeInput = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

/**
 * Lê a senha do formulário sem cortar espaços: o login compara a senha
 * exatamente como foi digitada, então a troca precisa gravar do mesmo jeito.
 */
export function readPassword(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value : "";
}

/** Regras da senha nova (troca no perfil e link de redefinição). */
export function validateNewPassword(input: {
  newPassword: string;
  confirmPassword: string;
}): PasswordValidationError | null {
  const { newPassword, confirmPassword } = input;
  if (!newPassword) {
    return { field: "newPassword", message: "Informe a nova senha." };
  }
  if (newPassword.length > PASSWORD_MAX_LENGTH) {
    return {
      field: "newPassword",
      message: `A nova senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
    };
  }
  if (newPassword.length < PASSWORD_MIN_LENGTH) {
    return {
      field: "newPassword",
      message: `A nova senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
    };
  }
  if (!/\p{L}/u.test(newPassword) || !/\d/.test(newPassword)) {
    return {
      field: "newPassword",
      message: "A nova senha deve ter letras e números.",
    };
  }
  if (!confirmPassword) {
    return { field: "confirmPassword", message: "Repita a nova senha." };
  }
  if (newPassword !== confirmPassword) {
    return {
      field: "confirmPassword",
      message: "A confirmação não confere com a nova senha.",
    };
  }
  return null;
}

export function validatePasswordChange(
  input: PasswordChangeInput,
): PasswordValidationError | null {
  if (!input.currentPassword) {
    return { field: "currentPassword", message: "Informe a senha atual." };
  }
  const newPasswordError = validateNewPassword(input);
  if (newPasswordError) return newPasswordError;
  if (input.newPassword === input.currentPassword) {
    return {
      field: "newPassword",
      message: "A nova senha deve ser diferente da atual.",
    };
  }
  return null;
}

/** Até duas iniciais do nome, para o avatar ("Robson Ferraz" -> "RF"). */
export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toLocaleUpperCase("pt-BR");
}

const DEVICE_LABELS: Record<string, string> = {
  Desktop: "Computador",
  Mobile: "Celular",
  Tablet: "Tablet",
};

/** "Chrome no Windows (Computador)", ou null quando não há dados. */
export function describeAccessDevice(access: {
  browserName?: string | null;
  osName?: string | null;
  deviceType?: string | null;
}) {
  const browser = access.browserName && access.browserName !== "Outro"
    ? access.browserName
    : null;
  const os = access.osName && access.osName !== "Outro" ? access.osName : null;
  const device = access.deviceType
    ? (DEVICE_LABELS[access.deviceType] ?? access.deviceType)
    : null;

  const main = browser && os ? `${browser} no ${os}` : (browser ?? os);
  if (main && device) return `${main} (${device})`;
  return main ?? device ?? null;
}
