import { runDailyNotificationChecks } from "@/lib/notifications/scheduled";
import {
  checkRequestRateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { NextRequest } from "next/server";

/**
 * Verificação diária de vencimentos.
 *
 * - GET: chamado pelo Cron da Vercel (vercel.json), que envia
 *   "Authorization: Bearer <CRON_SECRET>".
 * - POST: chamada manual com o cabeçalho "x-cron-secret".
 */
function configuredSecrets() {
  return [process.env.CRON_SECRET, process.env.NOTIFICATION_CRON_SECRET].filter(
    (value): value is string => Boolean(value),
  );
}

function isAuthorized(request: NextRequest, secrets: string[]) {
  const bearer = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  return secrets.some(
    (secret) => bearer === `Bearer ${secret}` || headerSecret === secret,
  );
}

async function handleDailyCheck(request: NextRequest) {
  const secrets = configuredSecrets();
  if (secrets.length === 0 && process.env.NODE_ENV === "production") {
    return Response.json({ error: "Cron secret not configured" }, { status: 503 });
  }
  if (secrets.length > 0 && !isAuthorized(request, secrets)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limit = checkRequestRateLimit(request, {
    key: "notification-daily-check",
    limit: 12,
    windowMs: 60 * 60 * 1_000,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await runDailyNotificationChecks();
  return Response.json({ ok: true, result });
}

export async function GET(request: NextRequest) {
  return handleDailyCheck(request);
}

export async function POST(request: NextRequest) {
  return handleDailyCheck(request);
}
