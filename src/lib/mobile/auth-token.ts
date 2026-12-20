import { encode } from "next-auth/jwt";

/**
 * Login do app (Android/iOS).
 *
 * O app recebe o mesmo JWT que o site guarda no cookie de sessão e o envia em
 * `Authorization: Bearer`. O proxy (src/proxy.ts) coloca esse token no cookie
 * antes de chegar na rota, então `auth()`, as permissões, o escopo de dados,
 * a auditoria e a queda de sessão após troca de senha funcionam iguais ao site.
 */

/** Quem trabalha em campo fica dias sem internet: o token do app dura 30 dias. */
export const MOBILE_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Rotas que aceitam o token do app no lugar do cookie. */
export const MOBILE_BEARER_PATH_PREFIXES = ["/api/mobile/", "/api/sincronizacao/"];

export function sessionCookieName(protocol: string) {
  return protocol === "https:"
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";
}

export function readBearerToken(headers: Headers) {
  const value = headers.get("authorization");
  if (!value) return null;
  const match = /^Bearer\s+([A-Za-z0-9._~+/=-]+)$/.exec(value.trim());
  return match ? match[1] : null;
}

export function acceptsMobileBearer(pathname: string) {
  return MOBILE_BEARER_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** Cabeçalho Cookie com o token do app, mantendo os demais cookies. */
export function cookieHeaderWithSessionToken(
  currentCookie: string | null,
  cookieName: string,
  token: string,
) {
  const others = (currentCookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith(`${cookieName}=`));
  return [...others, `${cookieName}=${token}`].join("; ");
}

export type MobileTokenUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  companyId: string;
  workspaceId: string;
};

export async function issueMobileToken(
  user: MobileTokenUser,
  options: { protocol: string; sessionKey: string; now?: number },
) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET não configurado.");

  return encode({
    secret,
    salt: sessionCookieName(options.protocol),
    maxAge: MOBILE_TOKEN_MAX_AGE_SECONDS,
    token: {
      sub: user.id,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
      workspaceId: user.workspaceId,
      loginAt: options.now ?? Date.now(),
      sessionKey: options.sessionKey,
      client: "mobile",
    },
  });
}

export function requestProtocol(request: Request) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return `${forwarded}:`;
  return new URL(request.url).protocol;
}
