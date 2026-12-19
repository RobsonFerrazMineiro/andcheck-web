"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changeMyPassword,
  type PasswordChangeState,
} from "@/lib/actions/profile-actions";
import { typography } from "@/lib/design-system";
import { PASSWORD_RULE_TEXT, type PasswordField } from "@/lib/profile";
import { toast } from "sonner";

const INITIAL_STATE: PasswordChangeState = {
  status: "idle",
  message: "",
};

const RULE_ID = "password-rule";

export function PasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    changeMyPassword,
    INITIAL_STATE,
  );
  // Erro mostrado embaixo do campo; some quando a pessoa volta a digitar.
  const [dismissedState, setDismissedState] =
    useState<PasswordChangeState | null>(null);
  const visibleError =
    state.status === "error" && state !== dismissedState ? state : null;

  useEffect(() => {
    if (state.status === "success") {
      toast.success(state.message);
      formRef.current?.reset();
      // Atualiza dados e libera o app se a senha era temporária.
      router.refresh();
    }
    if (state.status === "error") {
      if (state.field) {
        formRef.current
          ?.querySelector<HTMLInputElement>(`#${state.field}`)
          ?.focus();
      }
    }
  }, [state, router]);

  // Envio manual: com action={...} o React limpa os campos mesmo quando a
  // troca falha, e a pessoa teria de digitar tudo de novo.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  function errorFor(field: PasswordField) {
    return visibleError?.field === field ? visibleError.message : undefined;
  }

  function clearError(field: PasswordField) {
    if (visibleError?.field === field) setDismissedState(state);
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="space-y-4"
      noValidate
    >
      <div className="grid gap-3">
        <PasswordInput
          id="currentPassword"
          label="Senha atual"
          autoComplete="current-password"
          error={errorFor("currentPassword")}
          onInput={() => clearError("currentPassword")}
        />
        <PasswordInput
          id="newPassword"
          label="Nova senha"
          autoComplete="new-password"
          describedBy={RULE_ID}
          error={errorFor("newPassword")}
          onInput={() => clearError("newPassword")}
        />
        <PasswordInput
          id="confirmPassword"
          label="Repita a nova senha"
          autoComplete="new-password"
          error={errorFor("confirmPassword")}
          onInput={() => clearError("confirmPassword")}
        />
      </div>
      {visibleError && !visibleError.field ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {visibleError.message}
        </p>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p id={RULE_ID} className={`${typography.bodyMuted} text-muted-foreground`}>
          {PASSWORD_RULE_TEXT}
        </p>
        <Button
          type="submit"
          disabled={pending}
          className={`${typography.action} sm:shrink-0`}
        >
          {pending ? <Loader2 className="animate-spin" /> : <KeyRound />}
          Alterar senha
        </Button>
      </div>
    </form>
  );
}

export function PasswordInput({
  id,
  label,
  autoComplete,
  describedBy,
  error,
  onInput,
}: {
  id: PasswordField;
  label: string;
  autoComplete: string;
  describedBy?: string;
  error?: string;
  onInput: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const describedByIds =
    [error ? errorId : null, describedBy].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={256}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds}
          onInput={onInput}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-pressed={visible}
          title={visible ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground transition hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
