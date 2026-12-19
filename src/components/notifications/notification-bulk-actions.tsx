"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Archive, Check } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  archiveAllNotifications,
  markAllNotificationsAsRead,
} from "@/lib/actions/notification-actions";
import { control } from "@/lib/design-system";

export function NotificationBulkActions({
  unreadCount,
  totalCount,
  disabled = false,
}: {
  unreadCount: number;
  totalCount: number;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [archiveOpen, setArchiveOpen] = useState(false);

  function markAllRead() {
    startTransition(async () => {
      try {
        await markAllNotificationsAsRead();
        toast.success("Todas as notificações foram marcadas como lidas.");
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Não foi possível marcar as notificações como lidas.",
        );
      }
    });
  }

  function archiveAll() {
    startTransition(async () => {
      try {
        await archiveAllNotifications();
        toast.success("Notificações arquivadas.");
        setArchiveOpen(false);
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Não foi possível arquivar as notificações.",
        );
      }
    });
  }

  return (
    <>
      <ConfirmDialog
        open={archiveOpen}
        title="Arquivar todas as notificações"
        description={
          totalCount === 1
            ? "A notificação será removida da central e não poderá ser vista de novo."
            : `As ${totalCount} notificações serão removidas da central e não poderão ser vistas de novo.`
        }
        confirmLabel="Arquivar todas"
        destructive
        pending={isPending}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={archiveAll}
      />
      <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
        <Button
          type="button"
          size="sm"
          disabled={disabled || isPending || unreadCount === 0}
          onClick={markAllRead}
          className={`${control.buttonSm} w-full gap-1.5 px-3`}
        >
          <Check className="size-3.5" />
          Marcar como lidas
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || isPending || totalCount === 0}
          onClick={() => setArchiveOpen(true)}
          className={`${control.buttonSm} w-full gap-1.5 px-3`}
        >
          <Archive className="size-3.5" />
          Arquivar todas
        </Button>
      </div>
    </>
  );
}
