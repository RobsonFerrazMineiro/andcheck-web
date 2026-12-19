"use client";

import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  requestPasswordReset,
  type PasswordResetRequestState,
} from "@/lib/actions/password-reset-actions";

const INITIAL_STATE: PasswordResetRequestState = { status: "idle", message: "" };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordReset,
    INITIAL_STATE,
  );

  return (
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Esqueci minha senha</h2>
      {state.status === "sent" ? (
        <div className="mt-4 space-y-4">
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {state.message}
          </p>
          <p className="text-sm text-muted-foreground">
            Não chegou? Peça ao administrador da sua empresa para gerar uma
            senha temporária em Usuários.
          </p>
        </div>
      ) : (
        <form action={formAction} className="mt-2 flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Informe o e-mail da sua conta. Vamos mandar um link para você criar
            uma senha nova.
          </p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              aria-invalid={state.status === "error" ? true : undefined}
              aria-describedby={state.status === "error" ? "email-error" : undefined}
            />
            {state.status === "error" ? (
              <p id="email-error" className="text-sm text-destructive">
                {state.message}
              </p>
            ) : null}
          </div>
          <Button type="submit" disabled={pending} className="w-full">
            {pending && <Loader2 className="size-4 animate-spin" />}
            {pending ? "Enviando..." : "Enviar link"}
          </Button>
        </form>
      )}
      <Link
        href="/login"
        className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Voltar para o login
      </Link>
    </div>
  );
}
