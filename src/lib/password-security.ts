import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";

/** Senha fixa usada antes; quem ainda entra com ela precisa trocar. */
export const LEGACY_TEMPORARY_PASSWORD = "andcheck@2025";

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1_000;
export const PASSWORD_RESET_MAX_PER_HOUR = 3;

// Sem 0/O, 1/l/I, para a senha poder ser ditada ou copiada à mão.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const ALPHABET = LETTERS + DIGITS;

/** Senha temporária aleatória de 12 caracteres, sempre com letras e números. */
export function generateTemporaryPassword(length = 12) {
  const chars = Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]);
  chars[randomInt(length)] = DIGITS[randomInt(DIGITS.length)];
  if (!chars.some((char) => LETTERS.includes(char))) {
    const position = chars.findIndex((char) => DIGITS.includes(char));
    chars[(position + 1) % length] = LETTERS[randomInt(LETTERS.length)];
  }
  return chars.join("");
}

/**
 * A sessão vale só se o login foi feito depois da última troca de senha, ou
 * se foi ela mesma que fez a troca. Sessões antigas, sem a hora do login,
 * caem assim que a senha muda.
 */
export function isSessionRevoked(
  session: { loginAt?: number | null; sessionKey?: string | null },
  user: {
    password_changed_at: Date | null;
    password_changed_session?: string | null;
  },
) {
  const changedAt = user.password_changed_at;
  if (!changedAt) return false;
  if (session.sessionKey && session.sessionKey === user.password_changed_session) {
    return false;
  }
  const { loginAt } = session;
  if (typeof loginAt !== "number" || !Number.isFinite(loginAt)) return true;
  return loginAt < changedAt.getTime();
}

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createResetToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

/** Identifica cada login, para a troca de senha não derrubar quem a fez. */
export function createSessionKey() {
  return randomUUID();
}
