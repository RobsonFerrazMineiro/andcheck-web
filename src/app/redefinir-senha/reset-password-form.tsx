"use client";

import { Loader2 } from "lucide-react";
import { startTransition, useActionState, type FormEvent } from "react";

import { PasswordInput } from "@/app/(dashboard)/perfil/password-form";
import { Button } from "@/components/ui/button";
import {
  resetPasswordWithToken,
  type PasswordResetState,
} from "@/lib/actions/password-reset-actions";
import { PASSWORD_RULE_TEXT } from "@/lib/profile";

const INITIAL_STATE: PasswordResetState = { status: "idle", message: "" };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    resetPasswordWithToken,
    INITIAL_STATE,
  );
  const fieldError = (field: "newPassword" | "confirmPassword") =>
    state.status === "error" && state.field === field ? state.message : undefined;

  // Envio manual para os campos não se apagarem quando der erro.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Criar senha nova</h2>
      <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-4">
        <input type="hidden" name="token" value={token} />
        <PasswordInput
          id="newPassword"
          label="Nova senha"
          autoComplete="new-password"
          describedBy="reset-rule"
          error={fieldError("newPassword")}
          onInput={() => undefined}
        />
        <PasswordInput
          id="confirmPassword"
          label="Repita a nova senha"
          autoComplete="new-password"
          error={fieldError("confirmPassword")}
          onInput={() => undefined}
        />
        <p id="reset-rule" className="text-xs text-muted-foreground">
          {PASSWORD_RULE_TEXT}
        </p>
        {state.status === "error" && !state.field ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.message}
          </p>
        ) : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Salvando..." : "Salvar senha nova"}
        </Button>
      </form>
    </div>
  );
}
