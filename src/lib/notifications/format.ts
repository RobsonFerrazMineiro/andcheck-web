const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * Texto curto de quando a notificação chegou: "agora", "há 5 min",
 * "há 2 h", "ontem", "há 3 dias" ou a data (dd/mm/aaaa) depois de uma semana.
 */
export function formatNotificationTime(
  value: Date | string,
  now: Date = new Date(),
) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE_MS) return "agora";
  if (diff < HOUR_MS) return `há ${Math.floor(diff / MINUTE_MS)} min`;
  if (diff < DAY_MS) return `há ${Math.floor(diff / HOUR_MS)} h`;

  const days = Math.floor(diff / DAY_MS);
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;

  return date.toLocaleDateString("pt-BR");
}

/** Data e hora completas, para o texto de apoio (title) da data curta. */
export function formatNotificationDateTime(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pt-BR");
}

/**
 * Mensagem de apoio da notificação. Fica vazia quando só repete o código
 * que já aparece no título.
 */
export function notificationSummary(notification: {
  title: string;
  message: string;
}) {
  const message = notification.message.trim();
  if (!message) return "";

  const titleCode = notification.title.match(/[A-Z]{2,}-\d{4}-\d{4,}/)?.[0];
  if (titleCode && message.includes(titleCode)) {
    return "";
  }

  return message;
}

export function isNotificationUnread(status: string) {
  return status !== "READ" && status !== "ARCHIVED";
}
