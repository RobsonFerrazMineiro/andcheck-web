import { NotificationPreferencesClient } from "@/components/notifications/notification-preferences-client";
import {
  getEmailChannelStatus,
  getNotificationPreferences,
} from "@/lib/actions/notification-actions";
import { surface, typography } from "@/lib/design-system";
import { Bell } from "lucide-react";
import { ProfileTabs } from "../profile-tabs";

export default async function PerfilNotificacoesPage() {
  const [preferences, emailStatus] = await Promise.all([
    getNotificationPreferences(),
    getEmailChannelStatus(),
  ]);

  return (
    <div className="space-y-5">
      <div className={surface.pageHeader}>
        <p
          className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
        >
          <Bell className="size-4" />
          Conta e segurança
        </p>
        <h1 className={`${typography.pageTitle} text-foreground`}>
          Preferências de Notificação
        </h1>
        <p className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}>
          Escolha quais alertas deseja receber dentro do sistema e por e-mail.
        </p>
      </div>

      <ProfileTabs />

      <section className={surface.panel}>
        <div className={surface.panelHeaderSubtle}>
          <h2 className={typography.bodyStrong}>Canais por tipo de alerta</h2>
          <p className={`mt-1 ${typography.sectionDescription} text-muted-foreground`}>
            Alterações nos checkboxes são salvas automaticamente.
          </p>
        </div>
        <div className="p-4">
          <NotificationPreferencesClient
            preferences={preferences}
            emailStatus={emailStatus}
          />
        </div>
      </section>
    </div>
  );
}
