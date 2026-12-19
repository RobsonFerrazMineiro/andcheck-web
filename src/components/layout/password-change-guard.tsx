"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const ALLOWED_PATH = "/perfil";

/**
 * Enquanto a senha for temporária, qualquer tela leva de volta ao Meu Perfil,
 * onde a pessoa cria a senha nova.
 */
export function PasswordChangeGuard() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname !== ALLOWED_PATH) router.replace(ALLOWED_PATH);
  }, [pathname, router]);

  return null;
}
