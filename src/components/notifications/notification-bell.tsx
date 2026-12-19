"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  getNotificationBellData,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/actions/notification-actions";
import { notificationEntityPath } from "@/lib/notifications/catalog";
import {
  formatNotificationDateTime,
  formatNotificationTime,
  isNotificationUnread,
  notificationSummary,
} from "@/lib/notifications/format";
import {
  notificationSeverityTone,
  SEMANTIC_TONE_CLASSES,
} from "@/lib/semantic-tones";
import { cn } from "@/lib/utils";
import { Bell, Check, CheckCheck, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useExclusiveMenu } from "@/hooks/use-exclusive-menu";
import { surface, typography } from "@/lib/design-system";

const BELL_REFRESH_MS = 2 * 60 * 1000;

export type BellNotification = {
  id: string;
  title: string;
  message: string;
  severity: string;
  status: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: Date;
};

export function NotificationBell({
  unreadCount: initialUnreadCount,
  latest: initialLatest,
  className,
  buttonClassName,
  panelClassName,
}: {
  unreadCount: number;
  latest: BellNotification[];
  className?: string;
  buttonClassName?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [bellData, setBellData] = useState({
    unreadCount: initialUnreadCount,
    latest: initialLatest,
  });
  const [isPending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { toggleMenu } = useExclusiveMenu(open, setOpen);

  useDialogFocus(panelRef, open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;

    startTransition(async () => {
      const nextBellData = await getNotificationBellData();
      setBellData(nextBellData);
    });
  }, [open]);

  // Atualiza o número sozinho: a cada 2 minutos com o app visível e
  // sempre que a pessoa volta para o app (troca de aba ou de janela).
  useEffect(() => {
    let cancelled = false;
    let running = false;

    async function refresh() {
      if (running || document.visibilityState !== "visible") return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      running = true;
      try {
        const nextBellData = await getNotificationBellData();
        if (!cancelled && nextBellData) setBellData(nextBellData);
      } catch {
        // Sem conexão ou sessão expirada: mantém o que já está na tela.
      } finally {
        running = false;
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") void refresh();
    }

    const interval = window.setInterval(refresh, BELL_REFRESH_MS);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function markLocallyAsRead(id: string) {
    setBellData((current) => {
      const target = current.latest.find((item) => item.id === id);
      const wasUnread = target ? isNotificationUnread(target.status) : false;
      return {
        unreadCount: wasUnread
          ? Math.max(0, current.unreadCount - 1)
          : current.unreadCount,
        latest: current.latest.map((item) =>
          item.id === id ? { ...item, status: "READ" } : item,
        ),
      };
    });
  }

  function openNotification(notification: BellNotification) {
    setOpen(false);
    if (!isNotificationUnread(notification.status)) return;
    markLocallyAsRead(notification.id);
    void markNotificationAsRead(notification.id).catch(() => undefined);
  }

  function markAllRead() {
    startTransition(async () => {
      await markAllNotificationsAsRead();
      setBellData((current) => ({
        unreadCount: 0,
        latest: current.latest.map((item) =>
          isNotificationUnread(item.status) ? { ...item, status: "READ" } : item,
        ),
      }));
    });
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn("relative", buttonClassName)}
        aria-label={open ? "Fechar notificações" : "Abrir notificações"}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="notification-bell-panel"
        onClick={toggleMenu}
      >
        <Bell className="size-4" />
        {bellData.unreadCount > 0 && (
          <span className={`absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 leading-4 text-destructive-foreground ${typography.code}`}>
            {bellData.unreadCount > 99 ? "99+" : bellData.unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          ref={panelRef}
          id="notification-bell-panel"
          tabIndex={-1}
          role="dialog"
          aria-modal="false"
          aria-labelledby="notification-bell-title"
          className={cn(
            `fixed right-2 top-14 z-50 w-[min(24rem,calc(100vw-1rem))] text-popover-foreground sm:absolute sm:right-0 sm:top-10 sm:w-96 ${surface.popover}`,
            panelClassName,
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b p-3">
            <div>
              <p id="notification-bell-title" className={`${typography.bodyStrong} text-foreground`}>
                Notificações
              </p>
              <p className={`${typography.sectionDescription} text-muted-foreground`}>
                {bellData.unreadCount === 0
                  ? "Nenhuma não lida"
                  : bellData.unreadCount === 1
                    ? "1 não lida"
                    : `${bellData.unreadCount} não lidas`}
              </p>
            </div>
            {bellData.unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={isPending}
                onClick={markAllRead}
              >
                <CheckCheck className="size-3" />
                Marcar todas como lidas
              </Button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {bellData.latest.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="Nenhuma notificação recente"
                description="Novos alertas operacionais aparecerão aqui."
                className="border-0 py-6 shadow-none"
              />
            ) : (
              bellData.latest.map((notification) => {
                const unread = isNotificationUnread(notification.status);
                const summary = notificationSummary(notification);
                return (
                  <div
                    key={notification.id}
                    className={cn(
                      "flex items-start gap-1 border-b last:border-b-0",
                      unread && "bg-primary/5",
                    )}
                  >
                    <Link
                      href={notificationEntityPath(
                        notification.entityType,
                        notification.entityId,
                      )}
                      onClick={() => openNotification(notification)}
                      className="flex min-w-0 flex-1 items-start gap-3 p-3 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                    >
                      <span
                        className={`mt-1.5 size-2 shrink-0 rounded-full ${severityDot(notification.severity)}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "line-clamp-2",
                            typography.bodyStrong,
                            unread ? "text-foreground" : "font-normal text-muted-foreground",
                          )}
                        >
                          {notification.title}
                        </span>
                        {summary ? (
                          <span className={`mt-0.5 line-clamp-1 ${typography.sectionDescription} text-muted-foreground`}>
                            {summary}
                          </span>
                        ) : null}
                        <span
                          className={`mt-1 block ${typography.sectionDescription} text-muted-foreground`}
                          title={formatNotificationDateTime(notification.createdAt)}
                        >
                          {formatNotificationTime(notification.createdAt)}
                          {unread ? " · não lida" : ""}
                        </span>
                      </span>
                    </Link>
                    {unread && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="mr-1 mt-2 size-7 shrink-0"
                        aria-label={`Marcar "${notification.title}" como lida`}
                        title="Marcar como lida"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            await markNotificationAsRead(notification.id);
                            markLocallyAsRead(notification.id);
                          });
                        }}
                      >
                        <Check className="size-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div className="grid gap-1 border-t p-2">
            <Button asChild variant="ghost" size="sm" className={`justify-start ${typography.action}`}>
              <Link href="/notificacoes" onClick={() => setOpen(false)}>
                <Bell className="size-3.5" />
                Ver todas as notificações
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className={`justify-start ${typography.action}`}>
              <Link href="/perfil/notificacoes" onClick={() => setOpen(false)}>
                <Settings className="size-3.5" />
                Preferências de Notificação
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function severityDot(severity: string) {
  return SEMANTIC_TONE_CLASSES[notificationSeverityTone(severity)].dot;
}
