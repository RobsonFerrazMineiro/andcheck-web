"use client";

import { OfflineDataNotice } from "@/components/offline/offline-data-notice";
import { surface, typography } from "@/lib/design-system";
import { useOfflineSnapshotCache } from "@/lib/offline/use-offline-snapshot-cache";
import { getInitials } from "@/lib/profile";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarClock,
  History,
  IdCard,
  KeyRound,
  MapPin,
  MonitorSmartphone,
  ShieldCheck,
  TriangleAlert,
  User,
  Users,
} from "lucide-react";
import { useMemo, type ElementType } from "react";
import { PasswordForm } from "./password-form";
import { ProfileTabs } from "./profile-tabs";

const DATE_FORMATTER = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeStyle: "short",
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});

export type ProfileAccess = {
  at: string;
  device: string | null;
};

export type ProfileSnapshot = {
  name: string;
  email: string;
  companyName: string;
  workspaceName: string;
  roleLabels: string[];
  registration: string | null;
  department: string | null;
  position: string | null;
  createdAt: string;
  recentAccesses: ProfileAccess[];
};

/** O cache offline pode ter sido salvo por uma versão antiga da tela. */
function normalizeSnapshot(
  snapshot: Partial<ProfileSnapshot> | undefined,
  fallback: ProfileSnapshot,
): ProfileSnapshot {
  if (!snapshot) return fallback;
  return {
    ...fallback,
    ...snapshot,
    roleLabels: snapshot.roleLabels ?? fallback.roleLabels,
    registration: snapshot.registration ?? null,
    department: snapshot.department ?? null,
    position: snapshot.position ?? null,
    recentAccesses: Array.isArray(snapshot.recentAccesses)
      ? snapshot.recentAccesses
      : [],
  };
}

export function PerfilClient({
  initialProfile,
  mustChangePassword = false,
}: {
  initialProfile: ProfileSnapshot;
  mustChangePassword?: boolean;
}) {
  const initialProfiles = useMemo(() => [initialProfile], [initialProfile]);
  const {
    data: profiles,
    isOfflineFallback,
    lastCachedAt,
  } = useOfflineSnapshotCache({
    cacheKey: "profile:current",
    initialData: initialProfiles,
  });
  const profile = normalizeSnapshot(profiles[0], initialProfile);
  const previousAccess = profile.recentAccesses[1] ?? null;
  const rolesText = profile.roleLabels.join(", ") || "Sem perfil de acesso";

  return (
    <div className={surface.pageStack}>
      <div className={surface.pageHeaderResponsiveCompact}>
        <div>
          <p
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <User className="size-4" />
            Conta e segurança
          </p>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Meu Perfil
          </h1>
          <p className={`mt-0.5 ${typography.sectionDescription} text-muted-foreground`}>
            Seus dados de acesso ao AndCheck e a senha da sua conta.
          </p>
        </div>
      </div>

      {mustChangePassword ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Crie uma senha nova para continuar</p>
            <p className="mt-0.5 text-sm">
              Você entrou com uma senha temporária. Troque-a abaixo para liberar
              o restante do AndCheck.
            </p>
          </div>
        </div>
      ) : (
        <ProfileTabs />
      )}

      <OfflineDataNotice
        active={isOfflineFallback}
        label="perfil"
        lastCachedAt={lastCachedAt}
      />

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <section className={surface.panel} aria-labelledby="perfil-dados">
          <div className={surface.modalHeaderDarkWide}>
            <div className="flex items-start gap-4">
              <div
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent/60 text-lg font-semibold ring-1 ring-sidebar-border/60"
              >
                {getInitials(profile.name)}
              </div>
              <div className="min-w-0">
                <h2
                  id="perfil-dados"
                  className={`${typography.pageTitle} break-words leading-tight`}
                >
                  {profile.name}
                </h2>
                <p className={`mt-1 break-all ${typography.sectionDescription} ${surface.onDarkMutedText}`}>
                  {profile.email}
                </p>
              </div>
            </div>
          </div>
          <div className="grid gap-px bg-border sm:grid-cols-2">
            <SummaryTile icon={Building2} label="Empresa" value={profile.companyName} />
            <SummaryTile icon={MapPin} label="Workspace" value={profile.workspaceName} />
            <SummaryTile icon={ShieldCheck} label="Perfil de acesso" value={rolesText} />
            <SummaryTile icon={IdCard} label="Matrícula" value={profile.registration} />
            <SummaryTile icon={Users} label="Departamento" value={profile.department} />
            <SummaryTile icon={Briefcase} label="Cargo" value={profile.position} />
          </div>
          <p className={`border-t px-4 py-3 ${typography.bodyMuted} text-muted-foreground`}>
            Algum dado errado? Peça ao administrador da sua empresa para
            corrigir em Usuários.
          </p>
        </section>

        <div className="grid content-start gap-4">
          <section className={surface.panel} aria-labelledby="perfil-seguranca">
            <div className={surface.panelHeaderSubtle}>
              <h2
                id="perfil-seguranca"
                className={`flex items-center gap-2 ${typography.bodyStrong}`}
              >
                <KeyRound className="size-4" /> Segurança da conta
              </h2>
            </div>
            <div className="grid gap-4 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Info
                  icon={CalendarClock}
                  label="Conta criada em"
                  value={formatDate(profile.createdAt)}
                />
                <Info
                  icon={History}
                  label="Acesso anterior"
                  value={
                    previousAccess ? formatDate(previousAccess.at) : "Sem registro"
                  }
                  detail={previousAccess?.device ?? undefined}
                />
              </div>
              {isOfflineFallback ? (
                <div className={`p-4 ${surface.dashedBox}`}>
                  <p className={`${typography.sectionDescription} text-muted-foreground`}>
                    Para trocar a senha, conecte-se à internet.
                  </p>
                </div>
              ) : (
                <PasswordForm />
              )}
            </div>
          </section>

          <section className={surface.panel} aria-labelledby="perfil-acessos">
            <div className={surface.panelHeaderSubtle}>
              <h2
                id="perfil-acessos"
                className={`flex items-center gap-2 ${typography.bodyStrong}`}
              >
                <MonitorSmartphone className="size-4" /> Acessos recentes
              </h2>
              <p className={`mt-1 ${typography.sectionDescription} text-muted-foreground`}>
                Não reconhece algum acesso? Troque sua senha.
              </p>
            </div>
            {profile.recentAccesses.length === 0 ? (
              <p className={`p-4 ${typography.sectionDescription} text-muted-foreground`}>
                Nenhum acesso registrado ainda.
              </p>
            ) : (
              <ul className="divide-y">
                {profile.recentAccesses.map((access, index) => (
                  <li
                    key={`${access.at}-${index}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className={`truncate ${typography.bodyStrong}`}>
                        {access.device ?? "Aparelho não identificado"}
                      </p>
                      <p className={`${typography.bodyMuted} text-muted-foreground`}>
                        {formatDate(access.at, SHORT_DATE_FORMATTER)}
                      </p>
                    </div>
                    {index === 0 ? (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 px-2 py-0.5 ${typography.metaStrong} text-emerald-700 ${surface.outlinedChip} border-emerald-300 bg-emerald-50`}
                      >
                        <BadgeCheck className="size-3" aria-hidden="true" />
                        Mais recente
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function SummaryTile({
  icon: Icon,
  label,
  value,
}: {
  icon: ElementType;
  label: string;
  value: string | null;
}) {
  const text = value?.trim();
  return (
    <div className={surface.gridCellLg}>
      <div className="mb-2 flex items-center gap-2">
        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
        <p className={`${typography.sectionLabel} text-muted-foreground`}>
          {label}
        </p>
      </div>
      {text ? (
        <p className={`${typography.bodyStrong} break-words text-foreground`}>
          {text}
        </p>
      ) : (
        <p className={`${typography.bodyMuted} text-muted-foreground`}>
          Não informado
        </p>
      )}
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: ElementType;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className={`flex min-w-0 items-start gap-3 p-3 ${surface.subtleBox}`}>
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className={`${typography.sectionLabel} text-muted-foreground`}>
          {label}
        </p>
        <p className={`mt-1 break-words ${typography.bodyStrong}`}>{value}</p>
        {detail ? (
          <p className={`mt-0.5 break-words ${typography.bodyMuted} text-muted-foreground`}>
            {detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function formatDate(value: string, formatter = DATE_FORMATTER) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return formatter.format(date);
}
