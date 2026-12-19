import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  runDailyNotificationChecks: vi.fn(),
}));

vi.mock("@/lib/notifications/scheduled", () => ({
  runDailyNotificationChecks: mocks.runDailyNotificationChecks,
}));

import { GET, POST } from "@/app/api/notifications/daily-check/route";

function request(method: string, headers: Record<string, string> = {}, ip = "1.1.1.1") {
  return new NextRequest("https://app.andcheck.com.br/api/notifications/daily-check", {
    method,
    headers: { "x-forwarded-for": ip, ...headers },
  });
}

describe("rota do aviso diário de vencimentos", () => {
  beforeEach(() => {
    mocks.runDailyNotificationChecks.mockResolvedValue({ created: 0 });
    vi.stubEnv("CRON_SECRET", "segredo-vercel");
    vi.stubEnv("NOTIFICATION_CRON_SECRET", "segredo-manual");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("aceita o GET do Cron da Vercel com o Bearer certo", async () => {
    const response = await GET(
      request("GET", { authorization: "Bearer segredo-vercel" }, "10.0.0.1"),
    );
    expect(response.status).toBe(200);
    expect(mocks.runDailyNotificationChecks).toHaveBeenCalledOnce();
  });

  it("aceita o POST manual com x-cron-secret", async () => {
    const response = await POST(
      request("POST", { "x-cron-secret": "segredo-manual" }, "10.0.0.2"),
    );
    expect(response.status).toBe(200);
  });

  it("recusa chamadas sem o segredo", async () => {
    const response = await GET(
      request("GET", { authorization: "Bearer errado" }, "10.0.0.3"),
    );
    expect(response.status).toBe(401);
    expect(mocks.runDailyNotificationChecks).not.toHaveBeenCalled();
  });

  it("recusa em produção quando nenhum segredo está configurado", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("NOTIFICATION_CRON_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    const response = await GET(request("GET", {}, "10.0.0.4"));
    expect(response.status).toBe(503);
  });
});
