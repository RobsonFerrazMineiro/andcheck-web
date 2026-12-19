"use client";

import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  TemporaryPasswordDialog,
  type TemporaryPasswordInfo,
} from "@/components/users/temporary-password-dialog";
import { ActiveStatusBadge } from "@/components/shared/active-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterField, FilterShell } from "@/components/shared/filter-shell";
import { FormModal } from "@/components/shared/form-modal";
import { MobileFilterPanel } from "@/components/shared/mobile-filter-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createUser,
  deleteUser,
  resetUserPassword,
  setUserActive,
  updateUser,
} from "@/lib/actions/user-actions";
import { control, surface, typography } from "@/lib/design-system";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  companyId: string;
  registration: string | null;
  department: string | null;
  position: string | null;
  is_active: boolean;
  roles: Array<{
    id: string;
    code: string;
    name: string;
  }>;
};

export type RoleOption = {
  id: string;
  code: string;
  name: string;
};

export type CompanyOption = {
  id: string;
  name: string;
};

const ROLE_BADGE: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-700 border-purple-200",
  HSE_HYDRO: "bg-blue-100 text-blue-700 border-blue-200",
  HSE_GERENCIADORA: "bg-cyan-100 text-cyan-700 border-cyan-200",
  ADMIN_EMPRESA: "bg-violet-100 text-violet-700 border-violet-200",
  HSE_EMPRESA: "bg-emerald-100 text-emerald-700 border-emerald-200",
  PLANEJAMENTO: "bg-amber-100 text-amber-700 border-amber-200",
  SUPERVISOR: "bg-sky-100 text-sky-700 border-sky-200",
  ENCARREGADO: "bg-cyan-100 text-cyan-700 border-cyan-200",
  SUPERVISOR_ENCARREGADO: "bg-sky-100 text-sky-700 border-sky-200",
  MONTADOR_LIDER: "border-border bg-muted text-muted-foreground",
  AUDITOR: "border-border bg-muted text-muted-foreground",
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function RoleBadge({ role }: { role?: { code: string; name: string } }) {
  if (!role) {
    return (
      <Badge variant="outline" className={`rounded-md ${typography.sectionLabel}`}>
        Sem perfil
      </Badge>
    );
  }

  return (
    <span
      className={
        `${surface.badgeChip} ${typography.badge} ` +
        (ROLE_BADGE[role.code] ??
          "bg-muted text-muted-foreground border-border")
      }
    >
      <ShieldCheck className="w-3 h-3" />
      {role.name}
    </span>
  );
}

export function UsuariosClient({
  initialData,
  roles,
  companies,
  canSelectAnyCompany,
  currentUserId,
  currentUserCompanyId,
  currentUserRoleCodes,
}: {
  initialData: UserRow[];
  roles: RoleOption[];
  companies: CompanyOption[];
  canSelectAnyCompany: boolean;
  currentUserId: string | null;
  currentUserCompanyId: string | null;
  currentUserRoleCodes: string[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserRow | null>(null);
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [temporaryPassword, setTemporaryPassword] =
    useState<TemporaryPasswordInfo | null>(null);
  const [isPending, startTransition] = useTransition();

  const users = initialData;
  const activeCount = users.filter((user) => user.is_active).length;
  const inspectorCount = users.filter((user) =>
    user.roles.some((role) => role.code.includes("HSE")),
  ).length;
  const adminCount = users.filter((user) =>
    user.roles.some(
      (role) => role.code === "SUPER_ADMIN" || role.code === "ADMIN_EMPRESA",
    ),
  ).length;
  const selectedFormRole = roles.find(
    (role) => role.id === (selectedRoleId || editingUser?.roles[0]?.id || ""),
  );

  const filtered = useMemo(
    () =>
      users.filter((user) => {
        const role = user.roles[0];
        const matchSearch =
          !search ||
          user.name.toLowerCase().includes(search.toLowerCase()) ||
          user.email.toLowerCase().includes(search.toLowerCase()) ||
          (user.company ?? "").toLowerCase().includes(search.toLowerCase()) ||
          (user.registration ?? "")
            .toLowerCase()
            .includes(search.toLowerCase());
        const matchStatus =
          statusFilter === "all" ||
          (statusFilter === "active" && user.is_active) ||
          (statusFilter === "inactive" && !user.is_active) ||
          role?.code === statusFilter;

        return matchSearch && matchStatus;
      }),
    [search, statusFilter, users],
  );

  function handleCreateUser(formData: FormData) {
    startTransition(async () => {
      const toastId = toast.loading("Criando usuário...");
      try {
        const result = await createUser(formData);
        toast.success("Usuário criado.", { id: toastId });
        setTemporaryPassword({
          name: String(formData.get("name") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim().toLowerCase(),
          password: result.temporaryPassword,
        });
        setShowForm(false);
        setSelectedRoleId("");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Erro ao criar usuário.",
          { id: toastId },
        );
      }
    });
  }

  function handleUpdateUser(formData: FormData) {
    startTransition(async () => {
      const toastId = toast.loading("Atualizando usuário...");
      try {
        await updateUser(formData);
        toast.success("Usuário atualizado.", { id: toastId });
        setEditingUser(null);
        setSelectedRoleId("");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Erro ao atualizar usuário.",
          { id: toastId },
        );
      }
    });
  }

  function handleStatus(userId: string, isActive: boolean) {
    startTransition(async () => {
      try {
        await setUserActive(userId, isActive);
        toast.success(isActive ? "Usuário ativado." : "Usuário desativado.");
        setStatusTarget(null);
      } catch {
        toast.error("Não foi possível alterar o status.");
      }
    });
  }

  function handleResetPassword(user: UserRow) {
    startTransition(async () => {
      try {
        const result = await resetUserPassword(user.id);
        setResetTarget(null);
        setTemporaryPassword({
          name: user.name,
          email: user.email,
          password: result.temporaryPassword,
        });
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Não foi possível gerar a senha temporária.",
        );
      }
    });
  }

  function handleDelete(user: UserRow) {
    startTransition(async () => {
      try {
        const result = await deleteUser(user.id);
        toast.success(result.message);
        setDeleteTarget(null);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Não foi possível excluir.",
        );
      }
    });
  }

  return (
    <div className={`min-w-0 ${surface.pageStack}`}>
      <TemporaryPasswordDialog
        info={temporaryPassword}
        onClose={() => setTemporaryPassword(null)}
      />
      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="Gerar senha temporária"
        description="A senha atual deixa de funcionar e a pessoa sai de todos os aparelhos. No próximo acesso, ela cria uma senha nova."
        details={
          resetTarget ? (
            <div className="space-y-1">
              <p className={`${typography.bodyStrong} text-foreground`}>
                {resetTarget.name}
              </p>
              <p className={`${typography.bodyMuted} text-muted-foreground`}>
                {resetTarget.email}
              </p>
            </div>
          ) : null
        }
        confirmLabel="Gerar senha"
        pending={isPending}
        onCancel={() => setResetTarget(null)}
        onConfirm={() => {
          if (resetTarget) handleResetPassword(resetTarget);
        }}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir usuário"
        description="Esta ação remove o acesso do usuário de forma definitiva."
        details={
          deleteTarget ? (
            <div className="space-y-1">
              <p className={`${typography.bodyStrong} text-foreground`}>
                {deleteTarget.name}
              </p>
              <p className={`${typography.bodyMuted} text-muted-foreground`}>
                {deleteTarget.email}
              </p>
            </div>
          ) : null
        }
        confirmLabel="Excluir usuário"
        destructive
        pending={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) handleDelete(deleteTarget);
        }}
      />
      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={
          statusTarget?.is_active ? "Desativar usuário" : "Ativar usuário"
        }
        description={
          statusTarget?.is_active
            ? "O usuário perderá o acesso operacional ao sistema."
            : "O usuário voltará a ter acesso operacional ao sistema."
        }
        details={
          statusTarget ? (
            <div className="space-y-1">
              <p className={`${typography.bodyStrong} text-foreground`}>
                {statusTarget.name}
              </p>
              <p className={`${typography.bodyMuted} text-muted-foreground`}>
                {statusTarget.email}
              </p>
            </div>
          ) : null
        }
        confirmLabel={
          statusTarget?.is_active ? "Desativar usuário" : "Ativar usuário"
        }
        destructive={Boolean(statusTarget?.is_active)}
        pending={isPending}
        onCancel={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) handleStatus(statusTarget.id, !statusTarget.is_active);
        }}
      />
      <div className={surface.pageHeaderResponsive}>
        <div>
          <div
            className={`mb-1 flex items-center gap-2 ${typography.pageEyebrow} text-muted-foreground`}
          >
            <Users className="size-4" />
            AndCheck • Usuários
          </div>
          <h1 className={`${typography.pageTitle} text-foreground`}>
            Usuários
          </h1>
          <p
            className={`${typography.sectionDescription} text-muted-foreground mt-0.5`}
          >
            {activeCount} ativos · {users.length} total
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setSelectedRoleId("");
            setShowForm((current) => !current);
          }}
          className={`w-full sm:w-auto ${typography.action}`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          Novo Usuário
        </Button>
      </div>

      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            {
              label: "Total",
              value: users.length,
              icon: Users,
              iconClass: "text-muted-foreground",
              border: "border-l-4 border-l-muted-foreground",
              valueClass: "text-foreground",
            },
            {
              label: "Ativos",
              value: activeCount,
              icon: CheckCircle2,
              iconClass: "text-green-600",
              border: "border-l-4 border-l-green-500",
              valueClass: "text-green-700",
            },
            {
              label: "HSE",
              value: inspectorCount,
              icon: ShieldCheck,
              iconClass: "text-blue-600",
              border: "border-l-4 border-l-blue-500",
              valueClass: "text-blue-700",
            },
            {
              label: "Admins",
              value: adminCount,
              icon: KeyRound,
              iconClass: "text-purple-600",
              border: "border-l-4 border-l-purple-500",
              valueClass: "text-purple-700",
            },
          ] as Array<{
            label: string;
            value: number;
            icon: React.ElementType;
            iconClass: string;
            border: string;
            valueClass: string;
          }>
        ).map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`min-w-0 ${surface.kpiCard} ${card.border}`}
            >
              <div className={surface.kpiCardHeader}>
                <p
                  className={`${typography.sectionLabel} leading-tight text-muted-foreground`}
                >
                  {card.label}
                </p>
                <Icon className={"h-4 w-4 shrink-0 " + card.iconClass} />
              </div>
              <p
                className={`${typography.kpiValue} leading-none ${card.valueClass}`}
              >
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <FormModal
        open={showForm || Boolean(editingUser)}
        title={editingUser ? "Edição de Usuário" : "Cadastro de Usuário"}
        description={
          editingUser
            ? "Atualize os dados operacionais e o perfil de acesso."
            : "Cadastre o usuário e defina o perfil inicial de acesso."
        }
        maxWidth="max-w-5xl"
        onClose={() => {
          setShowForm(false);
          setEditingUser(null);
          setSelectedRoleId("");
        }}
      >
        <form
          key={editingUser?.id ?? "new-user"}
          action={editingUser ? handleUpdateUser : handleCreateUser}
          className="space-y-4"
        >
          {editingUser && (
            <input type="hidden" name="user_id" value={editingUser.id} />
          )}
          <div className={`flex items-center gap-2 ${surface.sectionDivider}`}>
            <Plus className="w-3.5 h-3.5 text-muted-foreground/60" />
            <p className={typography.panelTitle}>
              {editingUser ? "Edição de Usuário" : "Cadastro de Usuário"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field
              label="Nome *"
              name="name"
              placeholder="Nome completo"
              defaultValue={editingUser?.name}
            />
            <Field
              label="E-mail *"
              name="email"
              placeholder="email@empresa.com"
              defaultValue={editingUser?.email}
            />
            <CompanySelect
              companies={companies}
              canSelectAnyCompany={canSelectAnyCompany}
              defaultValue={editingUser?.companyId ?? companies[0]?.id}
            />
            <Field
              label="Matrícula"
              name="registration"
              placeholder="SUP-0001"
              defaultValue={editingUser?.registration ?? undefined}
            />
            <Field
              label="Departamento"
              name="department"
              placeholder="SMS"
              defaultValue={editingUser?.department ?? undefined}
            />
            <Field
              label="Cargo"
              name="position"
              placeholder="Supervisor"
              defaultValue={editingUser?.position ?? undefined}
            />
            <div className="space-y-1.5">
              <Label className={typography.panelTitle}>
                Perfil *
              </Label>
              <Select
                name="role_id"
                required
                defaultValue={editingUser?.roles[0]?.id}
                onValueChange={setSelectedRoleId}
              >
                <SelectTrigger className={control.selectSm}>
                  <SelectValue placeholder="Selecionar perfil" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedFormRole?.code === "HSE_GERENCIADORA" && (
              <div className={`px-3 py-2 ${typography.bodyStrong} ${surface.warningAlertMuted} md:col-span-3`}>
                Este perfil possui acesso operacional amplo aos dados do
                workspace autorizado. Use apenas para empresas gerenciadoras
                de HSE, como TUV Rheinland ou Arcadis.
              </div>
            )}
            <div className="space-y-1.5">
              <Label className={typography.panelTitle}>
                Status
              </Label>
              {editingUser?.id === currentUserId && (
                <input type="hidden" name="status" value="active" />
              )}
              <Select
                name="status"
                disabled={editingUser?.id === currentUserId}
                defaultValue={
                  editingUser?.is_active === false ? "inactive" : "active"
                }
              >
                <SelectTrigger className={control.selectSm}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativo</SelectItem>
                  <SelectItem value="inactive">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className={`flex justify-end gap-2 ${surface.topDivider}`}>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                setShowForm(false);
                setEditingUser(null);
                setSelectedRoleId("");
              }}
              className={typography.action}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className={typography.action}
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingUser ? "Atualizar Usuário" : "Salvar Usuário"}
            </Button>
          </div>
        </form>
      </FormModal>

      <MobileFilterPanel
        description="Busque usuários e filtre por status ou perfil."
        summary={`${filtered.length}/${users.length} · ${statusFilter === "all" ? "Todos" : statusFilter === "active" ? "Ativos" : statusFilter === "inactive" ? "Inativos" : roles.find((role) => role.code === statusFilter)?.name ?? "Perfil"}`}
      >
        <FilterShell
          title="Filtros"
          meta={`${filtered.length}/${users.length}`}
          contentClassName="flex flex-col gap-3 sm:flex-row"
        >
          <FilterField label="Busca" className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
            <Input
              placeholder="Buscar por nome, e-mail, matrícula ou empresa..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={control.inputSmWithIcon}
            />
          </div>
          </FilterField>
          <FilterField label="Status / perfil" className="sm:w-56">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className={`w-full sm:w-56 ${control.selectSm}`}>
              <SelectValue placeholder="Filtro" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Ativos</SelectItem>
              <SelectItem value="inactive">Inativos</SelectItem>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.code}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </FilterField>
        </FilterShell>
      </MobileFilterPanel>

      <div className={`min-w-0 ${surface.panel}`}>
        <div className="hidden lg:grid grid-cols-[40px_minmax(160px,1.5fr)_minmax(100px,1fr)_80px_minmax(140px,1.2fr)_minmax(120px,1fr)_90px_112px] gap-4 px-4 py-2.5 bg-sidebar border-b border-sidebar-border">
          {[
            "",
            "Nome",
            "Empresa",
            "Matrícula",
            "Perfil",
            "Departamento",
            "Status",
            "Ações",
          ].map((header) => (
            <p
              key={header}
              className={`${typography.sectionLabel} ${surface.tableHeaderCellMuted}`}
            >
              {header}
            </p>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Users}
              title="Nenhum usuário encontrado"
              description="Ajuste os filtros ou cadastre um usuário para liberar acesso ao ambiente."
              action={
                <Button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setSelectedRoleId("");
                    setShowForm(true);
                  }}
                  className={typography.action}
                >
                  <UserPlus className="size-3.5" />
                  Novo Usuário
                </Button>
              }
            />
          </div>
        ) : (
          <div className={surface.listDivider}>
            {filtered.map((user, index) => {
              const primaryRole = user.roles[0];
              const isCurrentUser = user.id === currentUserId;
              const deleteBlockReason = getDeleteBlockReason({
                actorCompanyId: currentUserCompanyId,
                actorRoleCodes: currentUserRoleCodes,
                isCurrentUser,
                target: user,
              });
              const canDeleteThisUser = !deleteBlockReason;
              return (
                <div
                  key={user.id}
                  className={
                    "grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 lg:grid-cols-[40px_minmax(160px,1.5fr)_minmax(100px,1fr)_80px_minmax(140px,1.2fr)_minmax(120px,1fr)_90px_112px] lg:gap-4 " +
                    (index % 2 === 1 ? surface.rowStripedOdd : surface.rowStripedEven)
                  }
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <span className={typography.action}>
                      {initials(user.name)}
                    </span>
                  </div>
                  <div className="min-w-0 lg:col-start-2">
                    <p
                      className={`truncate text-foreground ${typography.bodyStrong}`}
                    >
                      {user.name}
                    </p>
                    <p
                      className={`truncate text-muted-foreground ${typography.codeMuted}`}
                    >
                      {user.email}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 lg:hidden">
                      <RoleBadge role={primaryRole} />
                      <span className={`px-2 py-0.5 ${typography.bodyMuted} text-muted-foreground ${surface.outlinedChip}`}>
                        {user.company ?? "Sem empresa"}
                      </span>
                      {user.department && (
                        <span className={`px-2 py-0.5 ${typography.bodyMuted} text-muted-foreground ${surface.outlinedChip}`}>
                          {user.department}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className={`hidden truncate ${typography.sectionDescription} text-muted-foreground lg:block`}>
                    {user.company ?? "-"}
                  </p>
                  <p className={`hidden ${typography.codeMuted} text-muted-foreground lg:block`}>
                    {user.registration ?? "-"}
                  </p>
                  <div className="hidden min-w-0 lg:block">
                    <RoleBadge role={primaryRole} />
                  </div>
                  <p className={`hidden truncate ${typography.sectionDescription} text-muted-foreground lg:block`}>
                    {user.department ?? "-"}
                  </p>
                  <div className="hidden lg:flex">
                    <ActiveStatusBadge active={user.is_active} compact />
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-1">
                    <div className="lg:hidden">
                      <ActiveStatusBadge active={user.is_active} compact />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      disabled={isPending}
                      title="Editar usuário"
                      aria-label={`Editar usuário ${user.name}`}
                      onClick={() => {
                        setShowForm(false);
                        setEditingUser(user);
                        setSelectedRoleId(user.roles[0]?.id ?? "");
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      disabled={isPending || isCurrentUser}
                      onClick={() => setStatusTarget(user)}
                      aria-label={
                        user.is_active
                          ? `Desativar usuário ${user.name}`
                          : `Ativar usuário ${user.name}`
                      }
                      title={
                        isCurrentUser
                          ? "Não é permitido desativar o próprio usuário."
                          : user.is_active
                            ? "Desativar usuário"
                            : "Ativar usuário"
                      }
                    >
                      <Power className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      disabled={isPending || isCurrentUser}
                      onClick={() => setResetTarget(user)}
                      aria-label={`Gerar senha temporária para ${user.name}`}
                      title={
                        isCurrentUser
                          ? "Para trocar a sua senha, use Meu Perfil."
                          : "Gerar senha temporária"
                      }
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-sm"
                      disabled={isPending || !canDeleteThisUser}
                      onClick={() => setDeleteTarget(user)}
                      aria-label={`Excluir usuário ${user.name}`}
                      title={
                        deleteBlockReason ?? "Excluir usuário"
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className={surface.panelFooter}>
          <p className={`${typography.metaStrong} text-muted-foreground/40`}>
            {filtered.length} registro(s) · Módulo de usuários · AndCheck
          </p>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  placeholder,
  defaultValue,
}: {
  label: string;
  name: string;
  placeholder: string;
  defaultValue?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label
        htmlFor={name}
        className={typography.panelTitle}
      >
        {label}
      </Label>
      <Input
        id={name}
        name={name}
        placeholder={placeholder}
        defaultValue={defaultValue}
        required={label.includes("*")}
        className={control.inputSm}
      />
    </div>
  );
}

function getDeleteBlockReason({
  actorCompanyId,
  actorRoleCodes,
  isCurrentUser,
  target,
}: {
  actorCompanyId: string | null;
  actorRoleCodes: string[];
  isCurrentUser: boolean;
  target: UserRow;
}) {
  const actorIsSuperAdmin = actorRoleCodes.includes("SUPER_ADMIN");
  const actorIsCompanyAdmin = actorRoleCodes.includes("ADMIN_EMPRESA");
  const targetIsSuperAdmin = target.roles.some(
    (role) => role.code === "SUPER_ADMIN",
  );

  if (isCurrentUser) return "Você não pode excluir sua própria conta.";
  if (actorIsSuperAdmin) return null;
  if (!actorIsCompanyAdmin) return "Você não tem permissão para excluir usuários.";
  if (targetIsSuperAdmin) {
    return "Você não possui permissão para excluir um Super Admin.";
  }
  if (!actorCompanyId || target.companyId !== actorCompanyId) {
    return "Este usuário pertence a outra empresa.";
  }

  return null;
}

function CompanySelect({
  companies,
  canSelectAnyCompany,
  defaultValue,
}: {
  companies: CompanyOption[];
  canSelectAnyCompany: boolean;
  defaultValue?: string;
}) {
  const selectedCompanyId =
    defaultValue && companies.some((company) => company.id === defaultValue)
      ? defaultValue
      : companies[0]?.id;

  return (
    <div className="space-y-1.5">
      <Label className={typography.panelTitle}>
        Empresa *
      </Label>
      {!canSelectAnyCompany && selectedCompanyId && (
        <input type="hidden" name="companyId" value={selectedCompanyId} />
      )}
      <Select
        name={canSelectAnyCompany ? "companyId" : undefined}
        required={canSelectAnyCompany}
        disabled={!canSelectAnyCompany}
        defaultValue={selectedCompanyId}
      >
        <SelectTrigger className={control.selectSm}>
          <SelectValue placeholder="Selecionar empresa" />
        </SelectTrigger>
        <SelectContent>
          {companies.map((company) => (
            <SelectItem key={company.id} value={company.id}>
              {company.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
