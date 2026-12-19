import Image from "next/image";
import type { ReactNode } from "react";

import andcheckLogo from "../../../public/andcheck-logo.png";

/** Logo e fundo das telas públicas de acesso (login e senha). */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <h1 className="w-full max-w-72">
            <Image
              src={andcheckLogo}
              alt="AndCheck"
              width={288}
              height={96}
              className="h-auto w-full"
            />
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestão do ciclo de vida de andaimes industriais
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}
