import Image from "next/image";
import type { ReactNode } from "react";

import andcheckLogo from "../../../public/andcheck-logo.png";

/**
 * Fundo e card das telas públicas de acesso (login e senha): topo laranja em
 * curva com grade de andaime, fundo grafite, frase do produto e card branco
 * com a logo dentro.
 */
export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#171B22] px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[46%] bg-gradient-to-br from-[#C84F0A] to-[#8F3606] [clip-path:ellipse(90%_100%_at_50%_0%)] lg:h-[58%]"
      >
        <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px),linear-gradient(45deg,transparent_49.5%,#fff_49.5%,#fff_50.5%,transparent_50.5%)] [background-size:64px_64px]" />
      </div>
      <div className="flex w-full max-w-5xl flex-col items-center gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
        <section className="w-full max-w-sm text-white lg:max-w-md">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/80 lg:text-sm">
            Andaimes industriais
          </p>
          <h2 className="mt-2 text-2xl font-bold leading-tight lg:mt-3 lg:text-4xl">
            Inspeção, liberação e histórico de cada andaime em um só lugar.
          </h2>
          <ul className="mt-6 hidden space-y-2 text-sm text-white/80 lg:block">
            <li>• Checklist NR-18, NR-35 e NBR 6494</li>
            <li>• Etiqueta QR com status em campo</li>
            <li>• Alertas de vencimento</li>
          </ul>
        </section>
        <div className="w-full max-w-sm shrink-0 rounded-xl border border-border/60 bg-card p-8 text-card-foreground shadow-2xl">
          <div className="mb-6">
            <h1 className="-ml-4 w-full max-w-56">
              <Image
                src={andcheckLogo}
                alt="AndCheck"
                width={224}
                height={75}
                priority
                className="h-auto w-full"
              />
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Gestão do ciclo de vida de andaimes industriais
            </p>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
