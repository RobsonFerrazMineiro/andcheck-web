import { Suspense } from "react";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <AuthPageShell>
      <Suspense
        fallback={<div className="h-64 animate-pulse bg-muted rounded-xl" />}
      >
        <LoginForm />
      </Suspense>
    </AuthPageShell>
  );
}
