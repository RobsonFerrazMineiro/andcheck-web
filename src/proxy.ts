import { auth } from "@/auth";
import {
  acceptsMobileBearer,
  cookieHeaderWithSessionToken,
  readBearerToken,
  sessionCookieName,
} from "@/lib/mobile/auth-token";
import { checkRequestRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function isCrossOriginRequest(req: { headers: Headers; nextUrl: URL }) {
  const origin = req.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin !== req.nextUrl.origin;
  } catch {
    return true;
  }
}

export default auth((req) => {
  const isLoggedIn = Boolean(req.auth?.user?.id || req.auth?.user?.email);
  const { pathname } = req.nextUrl;

  if (MUTATING_METHODS.has(req.method) && isCrossOriginRequest(req)) {
    return new NextResponse(null, { status: 403 });
  }

  // Pedido de link de senha: limite por IP além do limite por conta.
  if (pathname.startsWith("/esqueci-senha") && req.method === "POST") {
    const limit = checkRequestRateLimit(req, {
      key: "password-reset-request",
      limit: 10,
      windowMs: 15 * 60 * 1_000,
    });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  }

  // Login do app: limite por IP além do bloqueio por conta.
  if (pathname === "/api/mobile/login" && req.method === "POST") {
    const limit = checkRequestRateLimit(req, {
      key: "mobile-login",
      limit: 20,
      windowMs: 15 * 60 * 1_000,
    });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  }

  // App (Android/iOS): o token vem em "Authorization: Bearer" e vira o cookie
  // de sessão, para as rotas validarem login e permissões como no site.
  // Sem token válido a própria rota responde 401 (não há redirecionamento).
  if (acceptsMobileBearer(pathname)) {
    const token = readBearerToken(req.headers);
    if (token) {
      const headers = new Headers(req.headers);
      headers.set(
        "cookie",
        cookieHeaderWithSessionToken(
          req.headers.get("cookie"),
          sessionCookieName(req.nextUrl.protocol),
          token,
        ),
      );
      return NextResponse.next({ request: { headers } });
    }
  }

  if (pathname.startsWith("/qr")) {
    const limit = checkRequestRateLimit(req, {
      key: "qr-public",
      limit: 120,
      windowMs: 60 * 1_000,
    });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  }

  const publicPaths = [
    "/login",
    "/logout",
    "/esqueci-senha",
    "/redefinir-senha",
    "/api/auth",
    "/api/connectivity",
    // Rotas do app: validam o token e respondem 401 por conta própria.
    "/api/mobile/",
    // Protegida pelo segredo do cron, não pela sessão.
    "/api/notifications/daily-check",
    "/qr",
    // Logo usada nos e-mails: o programa de e-mail baixa sem login.
    "/email/",
  ];
  const isPublic = publicPaths.some((path) => pathname.startsWith(path));

  if (!isLoggedIn && !isPublic) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isLoggedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|public/).*)",
  ],
};
