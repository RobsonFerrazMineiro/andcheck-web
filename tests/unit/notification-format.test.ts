import { describe, expect, it } from "vitest";

import {
  formatNotificationTime,
  isNotificationUnread,
  notificationSummary,
} from "@/lib/notifications/format";

const now = new Date("2026-12-19T12:00:00Z");

describe("formatNotificationTime", () => {
  it("mostra tempo relativo curto", () => {
    expect(formatNotificationTime(new Date("2026-12-19T11:59:30Z"), now)).toBe("agora");
    expect(formatNotificationTime(new Date("2026-12-19T11:55:00Z"), now)).toBe("há 5 min");
    expect(formatNotificationTime(new Date("2026-12-19T09:00:00Z"), now)).toBe("há 3 h");
    expect(formatNotificationTime(new Date("2026-12-18T10:00:00Z"), now)).toBe("ontem");
    expect(formatNotificationTime("2026-12-16T12:00:00Z", now)).toBe("há 3 dias");
  });

  it("mostra a data depois de uma semana", () => {
    expect(formatNotificationTime(new Date("2026-12-01T12:00:00Z"), now)).toBe(
      new Date("2026-12-01T12:00:00Z").toLocaleDateString("pt-BR"),
    );
  });

  it("retorna vazio para data inválida", () => {
    expect(formatNotificationTime("x", now)).toBe("");
  });
});

describe("notificationSummary", () => {
  it("esconde a mensagem que só repete o código do título", () => {
    expect(
      notificationSummary({
        title: "Andaime AND-2026-0001 vencido",
        message: "O andaime AND-2026-0001 está vencido.",
      }),
    ).toBe("");
    expect(notificationSummary({ title: "Aviso", message: " Texto " })).toBe("Texto");
  });
});

describe("isNotificationUnread", () => {
  it("considera não lida tudo que não foi lido nem arquivado", () => {
    expect(isNotificationUnread("PENDING")).toBe(true);
    expect(isNotificationUnread("SENT")).toBe(true);
    expect(isNotificationUnread("FAILED")).toBe(true);
    expect(isNotificationUnread("READ")).toBe(false);
    expect(isNotificationUnread("ARCHIVED")).toBe(false);
  });
});
