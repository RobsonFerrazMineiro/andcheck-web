"use client";

import { cn } from "@/lib/utils";
import { Bell, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/perfil", label: "Meus dados", icon: User },
  { href: "/perfil/notificacoes", label: "Notificações", icon: Bell },
] as const;

export function ProfileTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Seções do perfil"
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
