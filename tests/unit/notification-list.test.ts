import { describe, expect, it } from "vitest";

import {
  filtersFromLegacyParam,
  groupNotificationsByDay,
  matchesNotificationFilters,
  notificationDayGroup,
  notificationGroupLabel,
  type NotificationListItem,
} from "@/lib/notifications/list";

const base: NotificationListItem = {
  title: "Andaime AND-001 vencido",
  message: "O andaime AND-001 está vencido.",
  severity: "CRITICAL",
  status: "PENDING",
  type: "SCAFFOLD_EXPIRED",
  entityType: "SCAFFOLD",
  createdAt: "2026-12-19T12:00:00Z",
  company: { name: "Construtora Norte" },
  workspace: { name: "Área Sul" },
};
const none = { search: "", read: [], severity: [], group: [] };

describe("matchesNotificationFilters", () => {
  it("filtra por situação, gravidade, tipo e busca sem acento", () => {
    expect(matchesNotificationFilters(base, none)).toBe(true);
    expect(matchesNotificationFilters(base, { ...none, read: ["read"] })).toBe(false);
    expect(
      matchesNotificationFilters({ ...base, status: "READ" }, { ...none, read: ["read"] }),
    ).toBe(true);
    expect(
      matchesNotificationFilters(base, { ...none, severity: ["WARNING", "CRITICAL"] }),
    ).toBe(true);
    expect(matchesNotificationFilters(base, { ...none, group: ["DOCUMENT"] })).toBe(false);
    expect(matchesNotificationFilters(base, { ...none, search: "area sul" })).toBe(true);
    expect(matchesNotificationFilters(base, { ...none, search: "and-002" })).toBe(false);
  });

  it("nunca mostra arquivadas", () => {
    expect(matchesNotificationFilters({ ...base, status: "ARCHIVED" }, none)).toBe(false);
  });

  it("coloca documento de andaime no grupo Andaimes", () => {
    const doc = { ...base, type: "DOCUMENT_EXPIRED", entityType: "SCAFFOLD" };
    expect(notificationGroupLabel(doc)).toBe("Andaimes");
    expect(matchesNotificationFilters(doc, { ...none, group: ["SCAFFOLD"] })).toBe(true);
  });
});

describe("filtersFromLegacyParam", () => {
  it("aceita os links antigos ?filter=", () => {
    expect(filtersFromLegacyParam("unread").read).toEqual(["unread"]);
    expect(filtersFromLegacyParam("critical").severity).toEqual(["CRITICAL"]);
    expect(filtersFromLegacyParam("documents").group).toEqual(["DOCUMENT"]);
    expect(filtersFromLegacyParam(undefined)).toEqual(none);
  });
});

describe("agrupamento por dia", () => {
  const now = new Date(2026, 11, 19, 15, 0);

  it("classifica em hoje, ontem, esta semana e mais antigas", () => {
    expect(notificationDayGroup(new Date(2026, 11, 19, 8, 0), now)).toBe("today");
    expect(notificationDayGroup(new Date(2026, 11, 18, 23, 0), now)).toBe("yesterday");
    expect(notificationDayGroup(new Date(2026, 11, 15, 10, 0), now)).toBe("week");
    expect(notificationDayGroup(new Date(2026, 11, 1, 10, 0), now)).toBe("older");
  });

  it("monta blocos em ordem", () => {
    const groups = groupNotificationsByDay(
      [
        { createdAt: new Date(2026, 11, 19, 9).toISOString() },
        { createdAt: new Date(2026, 11, 19, 8).toISOString() },
        { createdAt: new Date(2026, 11, 18, 9).toISOString() },
        { createdAt: new Date(2026, 10, 1, 9).toISOString() },
      ],
      now,
    );
    expect(groups.map((group) => [group.label, group.items.length])).toEqual([
      ["Hoje", 2],
      ["Ontem", 1],
      ["Mais antigas", 1],
    ]);
  });
});
