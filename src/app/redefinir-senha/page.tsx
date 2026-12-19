import Link from "next/link";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { checkPasswordResetToken } from "@/lib/actions/password-reset-actions";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = { title: "Criar senha nova | AndCheck" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token: rawToken } = await searchParams;
  const token = typeof rawToken === "string" ? rawToken : "";
  const valid = await checkPasswordResetToken(token);

  return (
    <AuthPageShell>
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold">Link inválido</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Este link expirou ou já foi usado. Os links valem por 1 hora e só
            funcionam uma vez.
          </p>
          <Link
            href="/esqueci-senha"
            className="mt-5 inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Pedir um link novo
          </Link>
        </div>
      )}
    </AuthPageShell>
  );
}
