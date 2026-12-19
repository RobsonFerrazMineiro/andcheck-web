import "server-only";

import {
  NOTIFICATION_TYPE_LABELS,
  notificationEntityPath,
} from "@/lib/notifications/catalog";
import type { NotificationSeverity, NotificationType } from "@prisma/client";

export type NotificationEmailTemplateData = {
  title: string;
  message: string;
  severity: NotificationSeverity;
  notificationType: NotificationType;
  recipientName?: string | null;
  companyName?: string | null;
  workspaceName?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
  appBaseUrl?: string | null;
};

export type NotificationEmailRender = {
  subject: string;
  html: string;
  text: string;
  actionUrl: string;
  actionLabel: string;
};

const BRAND_NAME = "ANDCHECK";
const BRAND_PRIMARY = "#d35400";
const BRAND_DARK = "#111827";
const BRAND_MUTED = "#64748b";
const BRAND_BORDER = "#e2e8f0";
const BRAND_BACKGROUND = "#f8fafc";

const SEVERITY_TONES: Record<
  NotificationSeverity,
  { label: string; color: string; background: string }
> = {
  INFO: { label: "Informação", color: "#2563eb", background: "#eff6ff" },
  SUCCESS: { label: "Sucesso", color: "#047857", background: "#ecfdf5" },
  WARNING: { label: "Atenção", color: "#b45309", background: "#fffbeb" },
  CRITICAL: { label: "Crítica", color: "#b91c1c", background: "#fef2f2" },
};

const EVENT_LABELS: Partial<Record<NotificationType, string>> = {
  SCAFFOLD_CREATED: "Andaime criado",
  SCAFFOLD_RELEASED: "Andaime liberado",
  SCAFFOLD_REJECTED: "Andaime reprovado",
  SCAFFOLD_INTERDICTED: "Andaime interditado",
  SCAFFOLD_DISASSEMBLED: "Andaime desmontado",
  SCAFFOLD_EXPIRED: "Andaime vencido",
  SCAFFOLD_EXPIRING_SOON: "Andaime próximo do vencimento",
  INSPECTION_PENDING: "Inspeção pendente",
  INSPECTION_COMPLETED: "Inspeção realizada",
  INSPECTION_APPROVED: "Inspeção aprovada",
  INSPECTION_REJECTED: "Inspeção reprovada",
  INSPECTION_WITH_REMARKS: "Inspeção com ressalvas",
  NONCONFORMITY_OPENED: "NC aberta",
  NONCONFORMITY_IN_PROGRESS: "NC em tratamento",
  NONCONFORMITY_CORRECTED: "NC corrigida",
  NONCONFORMITY_CLOSED: "NC encerrada",
  NONCONFORMITY_EXPIRED: "NC vencida",
  NONCONFORMITY_EXPIRING_SOON: "NC próxima do vencimento",
  DOCUMENT_ATTACHED: "Documento anexado",
  DOCUMENT_EXPIRED: "Documento vencido",
  DOCUMENT_EXPIRING_SOON: "Documento próximo do vencimento",
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Ativo",
  ARCHIVED: "Arquivado",
  ASSIGNED: "Em correção",
  CANCELLED: "Cancelada",
  CLOSED: "Encerrada",
  CRITICAL: "Crítica",
  EXPIRED: "Vencido",
  IN_PROGRESS: "Em tratamento",
  OPEN: "Aberta",
  PENDING_VERIFICATION: "Pendente de verificação",
  REJECTED: "Rejeitada",
  aprovado: "Aprovado",
  aprovado_com_ressalvas: "Aprovado com ressalvas",
  conforme: "Conforme",
  desmontado: "Desmontado",
  em_montagem: "Em montagem",
  interditado: "Interditado",
  liberado: "Liberado",
  nao_aplicavel: "Não aplicável",
  nao_conforme: "Não conforme",
  pendente: "Pendente",
  pendente_liberacao: "Pendente de liberação",
  reprovado: "Reprovado",
  vencido: "Vencido",
};

export const NO_REPLY_NOTICE =
  "Por favor, não responda este e-mail: esta caixa não recebe mensagens.";

export function buildNotificationEmail(
  data: NotificationEmailTemplateData,
): NotificationEmailRender {
  const appBaseUrl = resolveAppBaseUrl(data.appBaseUrl);
  const actionPath = notificationEntityPath(data.entityType, data.entityId);
  const actionUrl = new URL(actionPath, appBaseUrl).toString();
  const actionLabel = actionLabelForEntity(data.entityType);
  const preferencesUrl = new URL("/perfil/notificacoes", appBaseUrl).toString();
  const appUrl = new URL("/", appBaseUrl).toString();
  const metadata = data.metadata ?? {};
  const severity = SEVERITY_TONES[data.severity];
  const eventLabel =
    EVENT_LABELS[data.notificationType] ??
    normalizeDisplayText(NOTIFICATION_TYPE_LABELS[data.notificationType]);
  const badgeLabel = eventLabel.toLocaleUpperCase("pt-BR");
  const displayTitle = normalizeDisplayText(data.title);
  const displayMessage = normalizeDisplayText(data.message);
  const tagLabel =
    stringValue(metadata.entityLabel) ?? stringValue(metadata.scaffoldCode);
  const year = data.occurredAt.getFullYear();

  const detailRows = compactRows([
    ["🏢", "Empresa", data.companyName],
    ["📍", "Workspace", data.workspaceName],
    ["•", "Severidade", severity.label],
    ["🔔", "Tipo de evento", eventLabel],
    ["📍", "Área", stringValue(metadata.area)],
    ["•", "Status", statusValue(metadata.status)],
    ["📄", "Documento", stringValue(metadata.documentTitle)],
    ["📁", "Categoria", stringValue(metadata.category)],
    ["📅", "Validade", dateValue(metadata.validityDate)],
    ["📅", "Prazo", dateValue(metadata.dueDate) ?? dateValue(metadata.expiryDate)],
    ["⏳", "Dias restantes", numberValue(metadata.daysUntilDue)],
    ["⏱️", "Dias em atraso", numberValue(metadata.daysOverdue)],
    ["📅", "Data/hora", formatDate(data.occurredAt)],
  ]);

  const detailsHtml = detailRows
    .map(
      ([icon, label, value]) =>
        `<tr><td style="padding:8px 0;width:22px;color:${BRAND_MUTED};font-size:13px;vertical-align:top">${escapeHtml(icon)}</td><td style="padding:8px 0;color:${BRAND_MUTED};font-size:13px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:8px 0;text-align:right;font-weight:700;color:${BRAND_DARK};font-size:13px;vertical-align:top">${escapeHtml(value)}</td></tr>`,
    )
    .join("");

  const greeting = data.recipientName
    ? `<p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.5">Olá, <strong style="color:${BRAND_DARK};font-weight:800">${escapeHtml(data.recipientName)}</strong>.</p>`
    : "";

  const tagHero = tagLabel
    ? `<div style="margin:14px 0 18px;padding:14px 16px;background:${BRAND_BACKGROUND};border-left:4px solid ${BRAND_PRIMARY};border-radius:6px"><p style="margin:0 0 5px;color:${BRAND_MUTED};font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase">TAG</p><p style="margin:0;color:${BRAND_DARK};font-size:24px;font-weight:900;letter-spacing:.02em">${escapeHtml(tagLabel)}</p></div>`
    : "";

  const contextLine = [data.companyName, data.workspaceName]
    .filter((value): value is string => Boolean(value))
    .join(" / ");

  const footerContext = contextLine
    ? `<p style="margin:8px 0 0;color:${BRAND_MUTED};font-size:12px">${escapeHtml(contextLine)}</p>`
    : "";

  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:${BRAND_BACKGROUND};font-family:Arial,Helvetica,sans-serif;color:${BRAND_DARK};-webkit-text-size-adjust:100%;text-size-adjust:100%">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:${BRAND_BACKGROUND};padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;border-collapse:collapse;background:#ffffff;border:1px solid ${BRAND_BORDER}">
            <tr>
              ${emailHeader(appBaseUrl, "Comunicação operacional")}
            </tr>
            <tr>
              <td style="padding:24px 22px 8px">
                <span style="display:inline-block;padding:6px 10px;background:${severity.background};color:${severity.color};border:1px solid ${severity.color};border-radius:6px;font-size:12px;font-weight:800;letter-spacing:.04em">${escapeHtml(badgeLabel)}</span>
                ${tagHero}
                ${greeting}
                <p style="margin:0 0 18px;color:#334155;font-size:15px;line-height:1.55">${escapeHtml(displayMessage)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 22px 20px">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-top:1px solid ${BRAND_BORDER};border-bottom:1px solid ${BRAND_BORDER};margin:0 0 20px">
                  ${detailsHtml}
                </table>
                <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:${BRAND_PRIMARY};color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 16px;border-radius:4px">${escapeHtml(actionLabel)}</a>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 22px;background:${BRAND_BACKGROUND};border-top:1px solid ${BRAND_BORDER};text-align:center">
                <p style="margin:0;color:${BRAND_MUTED};font-size:12px;line-height:1.5">Esta é uma mensagem automática enviada pelo AndCheck. Você pode revisar suas preferências de notificação no seu perfil.</p>
                <p style="margin:6px 0 0;color:${BRAND_MUTED};font-size:12px;line-height:1.5;font-weight:700">${NO_REPLY_NOTICE}</p>
                <p style="margin:8px 0 0;color:${BRAND_MUTED};font-size:12px;line-height:1.5"><a href="${escapeHtml(preferencesUrl)}" style="color:${BRAND_PRIMARY};font-weight:700;text-decoration:none">Preferências de notificação</a> &bull; <a href="${escapeHtml(appUrl)}" style="color:${BRAND_PRIMARY};font-weight:700;text-decoration:none">Abrir AndCheck</a></p>
                ${footerContext}
                <p style="margin:10px 0 0;color:${BRAND_DARK};font-size:12px;font-weight:800">AndCheck Enterprise</p>
                <p style="margin:2px 0 0;color:#94a3b8;font-size:11px">Plataforma Corporativa para Gestão de Inspeções Industriais</p>
                <p style="margin:8px 0 0;color:#94a3b8;font-size:11px">&copy; ${year} AndCheck</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textRows = detailRows.map(([, label, value]) => `${label}: ${value}`);
  const text = [
    BRAND_NAME,
    "",
    displayTitle,
    "",
    data.recipientName ? `Olá, ${data.recipientName}.` : "",
    tagLabel ? `TAG: ${tagLabel}` : "",
    displayMessage,
    "",
    ...textRows,
    "",
    `${actionLabel}: ${actionUrl}`,
    "",
    `Preferências de notificação: ${preferencesUrl}`,
    `Abrir AndCheck: ${appUrl}`,
    "",
    "AndCheck Enterprise",
    "Plataforma Corporativa para Gestão de Inspeções Industriais",
    "Esta é uma mensagem automática enviada pelo AndCheck.",
    NO_REPLY_NOTICE,
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    subject: `[AndCheck] ${displayTitle}`,
    html,
    text,
    actionUrl,
    actionLabel,
  };
}

export const EMAIL_LOGO_PATH = "/email/andcheck-logo-email.png";

/**
 * Cabeçalho branco com a logo. A imagem fica em public/email, que é
 * liberada sem login no proxy para os programas de e-mail conseguirem baixar.
 */
function emailHeader(appBaseUrl: string, caption: string) {
  const logoUrl = new URL(EMAIL_LOGO_PATH, appBaseUrl).toString();
  return `<td style="padding:16px 22px;background:#ffffff;border-bottom:4px solid ${BRAND_PRIMARY}">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
                  <tr>
                    <td style="vertical-align:middle"><img src="${escapeHtml(logoUrl)}" width="160" height="44" alt="AndCheck" style="display:block;width:160px;height:auto;border:0;outline:none;text-decoration:none;color:${BRAND_PRIMARY};font-weight:800;font-size:18px"></td>
                    <td align="right" style="color:${BRAND_MUTED};font-size:12px;vertical-align:middle">${escapeHtml(caption)}</td>
                  </tr>
                </table>
              </td>`;
}

function compactRows(
  rows: Array<[string, string, string | null | undefined]>,
) {
  return rows.filter(
    (row): row is [string, string, string] => Boolean(row[2]?.trim()),
  );
}

function actionLabelForEntity(entityType?: string | null) {
  if (entityType === "SCAFFOLD") return "Visualizar andaime";
  if (entityType === "INSPECTION") return "Visualizar inspeção";
  if (entityType === "NONCONFORMITY") return "Visualizar não conformidade";
  if (entityType === "DOCUMENT") return "Visualizar documento";
  return "Abrir no AndCheck";
}

function resolveAppBaseUrl(input?: string | null) {
  const raw = input || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  try {
    const url = new URL(raw);
    return url.toString();
  } catch {
    return "http://localhost:3000";
  }
}

function formatDate(date: Date) {
  return date.toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : null;
}

function statusValue(value: unknown) {
  const status = stringValue(value);
  if (!status) return null;
  return STATUS_LABELS[status] ?? humanizeStatus(status);
}

function humanizeStatus(value: string) {
  const normalized = value
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("pt-BR");
  return normalized.replace(/^\p{L}/u, (letter) =>
    letter.toLocaleUpperCase("pt-BR"),
  );
}

function normalizeDisplayText(value: string) {
  return value
    .replaceAll("Inspecao", "Inspeção")
    .replaceAll("inspecao", "inspeção")
    .replaceAll("Notificacao", "Notificação")
    .replaceAll("notificacao", "notificação")
    .replaceAll("nao conformidade", "não conformidade")
    .replaceAll("Nao conformidade", "Não conformidade")
    .replaceAll("proximo", "próximo")
    .replaceAll("Proximo", "Próximo")
    .replaceAll("proxima", "próxima")
    .replaceAll("Proxima", "Próxima")
    .replaceAll("esta vencido", "está vencido")
    .replaceAll("esta vencida", "está vencida");
}

function dateValue(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return formatDate(date);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export type NotificationDigestItem = {
  title: string;
  message: string;
  severity: NotificationSeverity;
  entityType?: string | null;
  entityId?: string | null;
  companyName?: string | null;
  workspaceName?: string | null;
};

export type NotificationDigestData = {
  recipientName?: string | null;
  items: NotificationDigestItem[];
  occurredAt: Date;
  appBaseUrl?: string | null;
};

const DIGEST_SEVERITY_ORDER: Record<NotificationSeverity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
  SUCCESS: 3,
};

const DIGEST_SECTION_TITLES: Record<NotificationSeverity, string> = {
  CRITICAL: "Vencidos",
  WARNING: "Próximos do vencimento",
  INFO: "Outros avisos",
  SUCCESS: "Outros avisos",
};

/**
 * E-mail único do aviso diário: junta todos os vencimentos do dia de uma
 * pessoa, separados em "Vencidos" e "Próximos do vencimento".
 */
export function buildNotificationDigestEmail(
  data: NotificationDigestData,
): Omit<NotificationEmailRender, "actionLabel"> {
  const appBaseUrl = resolveAppBaseUrl(data.appBaseUrl);
  const actionUrl = new URL("/notificacoes", appBaseUrl).toString();
  const preferencesUrl = new URL("/perfil/notificacoes", appBaseUrl).toString();
  const items = [...data.items].sort(
    (a, b) => DIGEST_SEVERITY_ORDER[a.severity] - DIGEST_SEVERITY_ORDER[b.severity],
  );
  const critical = items.filter((item) => item.severity === "CRITICAL").length;
  const warning = items.filter((item) => item.severity === "WARNING").length;
  const others = items.length - critical - warning;
  const summaryParts = [
    critical > 0 ? `${critical} ${critical === 1 ? "vencido" : "vencidos"}` : null,
    warning > 0
      ? `${warning} ${warning === 1 ? "próximo do vencimento" : "próximos do vencimento"}`
      : null,
    others > 0 ? `${others} ${others === 1 ? "outro aviso" : "outros avisos"}` : null,
  ].filter((part): part is string => Boolean(part));
  const summary = joinPortuguese(summaryParts);
  const dateLabel = data.occurredAt.toLocaleDateString("pt-BR", {
    timeZone: "America/Fortaleza",
  });
  const year = data.occurredAt.getFullYear();

  const sections: { title: string; tone: (typeof SEVERITY_TONES)[NotificationSeverity]; items: NotificationDigestItem[] }[] = [];
  for (const item of items) {
    const title = DIGEST_SECTION_TITLES[item.severity];
    const last = sections[sections.length - 1];
    if (last && last.title === title) last.items.push(item);
    else sections.push({ title, tone: SEVERITY_TONES[item.severity], items: [item] });
  }

  const itemUrl = (item: NotificationDigestItem) =>
    new URL(notificationEntityPath(item.entityType, item.entityId), appBaseUrl).toString();
  const itemContext = (item: NotificationDigestItem) =>
    [item.companyName, item.workspaceName]
      .filter((value): value is string => Boolean(value))
      .join(" / ");

  const sectionsHtml = sections
    .map((section) => {
      const rows = section.items
        .map((item) => {
          const context = itemContext(item);
          return `<tr><td style="padding:10px 0;border-bottom:1px solid ${BRAND_BORDER};vertical-align:top"><a href="${escapeHtml(itemUrl(item))}" style="color:${BRAND_DARK};font-weight:700;font-size:14px;text-decoration:none">${escapeHtml(normalizeDisplayText(item.title))}</a><p style="margin:3px 0 0;color:#334155;font-size:13px;line-height:1.45">${escapeHtml(normalizeDisplayText(item.message))}</p>${context ? `<p style="margin:3px 0 0;color:${BRAND_MUTED};font-size:12px">${escapeHtml(context)}</p>` : ""}</td></tr>`;
        })
        .join("");
      return `<p style="margin:18px 0 6px;color:${section.tone.color};font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase">${escapeHtml(section.title)} (${section.items.length})</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-top:1px solid ${BRAND_BORDER}">${rows}</table>`;
    })
    .join("");

  const greeting = data.recipientName
    ? `<p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.5">Olá, <strong style="color:${BRAND_DARK};font-weight:800">${escapeHtml(data.recipientName)}</strong>.</p>`
    : "";

  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:${BRAND_BACKGROUND};font-family:Arial,Helvetica,sans-serif;color:${BRAND_DARK};-webkit-text-size-adjust:100%;text-size-adjust:100%">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:${BRAND_BACKGROUND};padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;border-collapse:collapse;background:#ffffff;border:1px solid ${BRAND_BORDER}">
            <tr>
              ${emailHeader(appBaseUrl, "Resumo diário")}
            </tr>
            <tr>
              <td style="padding:24px 22px 8px">
                <span style="display:inline-block;padding:6px 10px;background:${BRAND_BACKGROUND};color:${BRAND_PRIMARY};border:1px solid ${BRAND_PRIMARY};border-radius:6px;font-size:12px;font-weight:800;letter-spacing:.04em">RESUMO DIÁRIO · ${escapeHtml(dateLabel)}</span>
                <div style="height:14px"></div>
                ${greeting}
                <p style="margin:0;color:#334155;font-size:15px;line-height:1.55">Hoje você tem <strong>${escapeHtml(summary)}</strong>.</p>
                ${sectionsHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 22px 22px">
                <a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:${BRAND_PRIMARY};color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 16px;border-radius:4px">Ver notificações</a>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 22px;background:${BRAND_BACKGROUND};border-top:1px solid ${BRAND_BORDER};text-align:center">
                <p style="margin:0;color:${BRAND_MUTED};font-size:12px;line-height:1.5">Esta é uma mensagem automática enviada pelo AndCheck uma vez por dia.</p>
                <p style="margin:6px 0 0;color:${BRAND_MUTED};font-size:12px;line-height:1.5;font-weight:700">${NO_REPLY_NOTICE}</p>
                <p style="margin:8px 0 0;color:${BRAND_MUTED};font-size:12px;line-height:1.5"><a href="${escapeHtml(preferencesUrl)}" style="color:${BRAND_PRIMARY};font-weight:700;text-decoration:none">Preferências de notificação</a></p>
                <p style="margin:8px 0 0;color:#94a3b8;font-size:11px">&copy; ${year} AndCheck</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${BRAND_NAME} · Resumo diário · ${dateLabel}`,
    "",
    data.recipientName ? `Olá, ${data.recipientName}.` : "",
    `Hoje você tem ${summary}.`,
    ...sections.flatMap((section) => [
      "",
      `${section.title} (${section.items.length})`,
      ...section.items.map(
        (item) =>
          `- ${normalizeDisplayText(item.title)}: ${normalizeDisplayText(item.message)} ${itemUrl(item)}`,
      ),
    ]),
    "",
    `Ver notificações: ${actionUrl}`,
    `Preferências de notificação: ${preferencesUrl}`,
    "",
    NO_REPLY_NOTICE,
  ]
    .filter((line, index, lines) => line !== "" || (index > 0 && lines[index - 1] !== ""))
    .join("\n")
    .trim();

  return {
    subject: `[AndCheck] Resumo diário: ${summary}`,
    html,
    text,
    actionUrl,
  };
}

function joinPortuguese(parts: string[]) {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

export type PasswordResetEmailData = {
  recipientName: string;
  resetUrl: string;
  expiresInMinutes: number;
  appBaseUrl?: string | null;
  occurredAt?: Date;
};

/** E-mail do "Esqueci minha senha", no mesmo visual dos outros e-mails. */
export function buildPasswordResetEmail(data: PasswordResetEmailData) {
  const appBaseUrl = resolveAppBaseUrl(data.appBaseUrl);
  const year = (data.occurredAt ?? new Date()).getFullYear();
  const subject = "Redefinir sua senha do AndCheck";
  const text = [
    `Olá, ${data.recipientName}.`,
    "",
    "Recebemos um pedido para redefinir a sua senha do AndCheck.",
    `Para criar uma senha nova, abra este link (vale por ${data.expiresInMinutes} minutos e só pode ser usado uma vez):`,
    data.resetUrl,
    "",
    "Se não foi você, ignore este e-mail. Sua senha continua a mesma.",
    "",
    NO_REPLY_NOTICE,
  ].join("\n");

  const html = `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:${BRAND_BACKGROUND};font-family:Arial,Helvetica,sans-serif;color:${BRAND_DARK};-webkit-text-size-adjust:100%;text-size-adjust:100%">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:${BRAND_BACKGROUND};padding:24px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;border-collapse:collapse;background:#ffffff;border:1px solid ${BRAND_BORDER}">
            <tr>
              ${emailHeader(appBaseUrl, "Segurança da conta")}
            </tr>
            <tr>
              <td style="padding:24px 22px 8px">
                <p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.5">Olá, <strong style="color:${BRAND_DARK};font-weight:800">${escapeHtml(data.recipientName)}</strong>.</p>
                <p style="margin:0;color:#334155;font-size:15px;line-height:1.55">Recebemos um pedido para redefinir a sua senha do AndCheck. Clique no botão para criar uma senha nova.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 22px 8px">
                <a href="${escapeHtml(data.resetUrl)}" style="display:inline-block;background:${BRAND_PRIMARY};color:#ffffff;text-decoration:none;font-weight:800;font-size:14px;padding:12px 16px;border-radius:4px">Criar senha nova</a>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 22px 22px">
                <p style="margin:0;color:${BRAND_MUTED};font-size:13px;line-height:1.5">O link vale por ${data.expiresInMinutes} minutos e só pode ser usado uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 22px;background:${BRAND_BACKGROUND};border-top:1px solid ${BRAND_BORDER};text-align:center">
                <p style="margin:0;color:${BRAND_MUTED};font-size:12px;line-height:1.5">Esta é uma mensagem automática do AndCheck.</p>
                <p style="margin:6px 0 0;color:${BRAND_MUTED};font-size:12px;line-height:1.5;font-weight:700">${NO_REPLY_NOTICE}</p>
                <p style="margin:8px 0 0;color:#94a3b8;font-size:11px">&copy; ${year} AndCheck</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
