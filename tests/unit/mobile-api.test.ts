import { decode } from "next-auth/jwt";
import { afterEach, describe, expect, it } from "vitest";

import {
  acceptsMobileBearer,
  cookieHeaderWithSessionToken,
  issueMobileToken,
  MOBILE_TOKEN_MAX_AGE_SECONDS,
  readBearerToken,
  sessionCookieName,
} from "@/lib/mobile/auth-token";
import { buildMobileDashboard, type MobileScaffoldSummary } from "@/lib/mobile/dto";
import { parseScaffoldTagFromQr } from "@/lib/mobile/qr";

const SECRET = "test-secret-test-secret-test-secret-1234";

describe("token do app", () => {
  const previous = process.env.AUTH_SECRET;
  afterEach(() => {
    process.env.AUTH_SECRET = previous;
  });

  it("gera um token que o login do site sabe ler, com validade de 30 dias", async () => {
    process.env.AUTH_SECRET = SECRET;
    const now = Date.now();
    const token = await issueMobileToken(
      {
        id: "user-1",
        name: "Inspetor",
        email: "inspetor@andcheck.com.br",
        role: "inspector",
        companyId: "company-1",
        workspaceId: "workspace-1",
      },
      { protocol: "https:", sessionKey: "key-1", now },
    );

    const decoded = await decode({
      token,
      secret: SECRET,
      salt: "__Secure-authjs.session-token",
    });
    expect(decoded).toMatchObject({
      id: "user-1",
      email: "inspetor@andcheck.com.br",
      loginAt: now,
      sessionKey: "key-1",
      client: "mobile",
    });
    const expiresInSeconds = (decoded?.exp ?? 0) - Math.floor(now / 1000);
    expect(expiresInSeconds).toBeGreaterThan(MOBILE_TOKEN_MAX_AGE_SECONDS - 60);
  });

  it("usa o nome de cookie certo para http e https", () => {
    expect(sessionCookieName("https:")).toBe("__Secure-authjs.session-token");
    expect(sessionCookieName("http:")).toBe("authjs.session-token");
  });

  it("lê só cabeçalhos Bearer válidos", () => {
    expect(readBearerToken(new Headers({ authorization: "Bearer abc.def-1" }))).toBe(
      "abc.def-1",
    );
    expect(readBearerToken(new Headers({ authorization: "Basic abc" }))).toBeNull();
    expect(readBearerToken(new Headers({ authorization: "Bearer a b" }))).toBeNull();
    expect(readBearerToken(new Headers())).toBeNull();
  });

  it("aceita o token só nas rotas do app e da sincronização", () => {
    expect(acceptsMobileBearer("/api/mobile/scaffolds")).toBe(true);
    expect(acceptsMobileBearer("/api/sincronizacao/sync")).toBe(true);
    expect(acceptsMobileBearer("/usuarios")).toBe(false);
    expect(acceptsMobileBearer("/api/relatorios/pdf")).toBe(false);
  });

  it("troca o cookie de sessão e mantém os outros", () => {
    expect(
      cookieHeaderWithSessionToken(
        "a=1; authjs.session-token=velho; b=2",
        "authjs.session-token",
        "novo",
      ),
    ).toBe("a=1; b=2; authjs.session-token=novo");
    expect(cookieHeaderWithSessionToken(null, "x", "t")).toBe("x=t");
  });
});

describe("leitura do QR", () => {
  it("aceita a TAG ou o link impresso na etiqueta", () => {
    expect(parseScaffoldTagFromQr("AND-2026-0001")).toBe("AND-2026-0001");
    expect(
      parseScaffoldTagFromQr("https://app.andcheck.com.br/qr/AND-2026-0001"),
    ).toBe("AND-2026-0001");
    expect(parseScaffoldTagFromQr(" http://localhost:3000/qr/sc_01?x=1 ")).toBe("sc_01");
  });

  it("recusa conteúdo que não é de andaime", () => {
    expect(parseScaffoldTagFromQr("https://exemplo.com/outra/coisa")).toBeNull();
    expect(parseScaffoldTagFromQr("texto com espaço")).toBeNull();
    expect(parseScaffoldTagFromQr("")).toBeNull();
  });
});

describe("painel do app", () => {
  const base: MobileScaffoldSummary = {
    id: "1",
    code: "AND-1",
    tag: "AND-1",
    type: "tubular",
    typeLabel: "Tubular",
    status: "liberado",
    statusLabel: "Liberado",
    location: "Local",
    area: "Área",
    validityDate: null,
    companyName: null,
    inspectionCount: 0,
    lastInspectionAt: null,
    lastActivityAt: null,
  };

  it("conta por status e lista os que vencem em até 3 dias", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const result = buildMobileDashboard(
      [
        { ...base, id: "a", validityDate: "2026-12-22T12:00:00Z" },
        { ...base, id: "b", validityDate: "2026-12-21T12:00:00Z" },
        { ...base, id: "c", validityDate: "2027-01-30T12:00:00Z" },
        { ...base, id: "d", status: "vencido", validityDate: "2026-12-01T12:00:00Z" },
        { ...base, id: "e", status: "em_montagem" },
      ],
      now,
    );
    expect(result.totals).toMatchObject({
      total: 5,
      liberado: 3,
      vencido: 1,
      emMontagem: 1,
    });
    expect(result.expiringSoon.map((item) => item.id)).toEqual(["b", "a"]);
  });
});

describe("toInspectionSummary", () => {
  it("calcula validade, vencida e itens não conformes", async () => {
    const { toInspectionSummary } = await import("@/lib/mobile/dto");
    const summary = toInspectionSummary(
      {
        id: "i1",
        scaffold_id: "s1",
        scaffold_code: "AND-26-00001",
        date: new Date("2026-12-01T12:00:00Z"),
        inspector_name: "Ana",
        result: "aprovado",
        validity_days: 7,
        photos: ["a", "b"],
        scaffold: { code: "AND-26-00001", location: "Torre", area: "Clarificação", tenantCompany: { name: "Hydro" } },
        _count: { checklist: 2, signatures: 1 },
      },
      new Date("2026-12-20T12:00:00Z"),
    );
    expect(summary).toMatchObject({
      scaffoldCode: "AND-26-00001",
      validUntil: "2026-12-08T12:00:00.000Z",
      status: "vencido",
      nonConformingItems: 2,
      photoCount: 2,
      signatureCount: 1,
      companyName: "Hydro",
    });
  });
});

describe("toScaffoldSummary lastActivityAt", () => {
  it("usa a última inspeção ou, sem ela, o cadastro", async () => {
    const { toScaffoldSummary } = await import("@/lib/mobile/dto");
    const base = { id: "s", code: "AND-26-00001", tag: "AND-26-00001", type: "tubular", status: "liberado", location: "", area: "", created_at: new Date("2026-01-01T00:00:00Z") };
    expect(toScaffoldSummary(base).lastActivityAt).toBe("2026-01-01T00:00:00.000Z");
    expect(toScaffoldSummary({ ...base, inspections: [{ date: new Date("2026-12-01T00:00:00Z") }] }).lastActivityAt).toBe("2026-12-01T00:00:00.000Z");
  });
});
