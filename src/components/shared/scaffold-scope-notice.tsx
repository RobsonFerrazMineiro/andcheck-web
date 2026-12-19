import { Construction, X } from "lucide-react";
import Link from "next/link";

import { surface, typography } from "@/lib/design-system";

export type ScaffoldScope = { id: string; code: string };

/** Lê ?scaffold_id=&scaffold_code= vindos do botão "Ver todas" do andaime. */
export function parseScaffoldScope(params: {
  scaffold_id?: string | string[];
  scaffold_code?: string | string[];
}): ScaffoldScope | null {
  const id = Array.isArray(params.scaffold_id)
    ? params.scaffold_id[0]
    : params.scaffold_id;
  if (!id || id.length > 64) return null;
  const rawCode = Array.isArray(params.scaffold_code)
    ? params.scaffold_code[0]
    : params.scaffold_code;
  const code = rawCode && rawCode.length <= 64 ? rawCode : id;
  return { id, code };
}

export function ScaffoldScopeNotice({
  scope,
  description,
  clearHref,
}: {
  scope: ScaffoldScope;
  description: string;
  clearHref: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 ${surface.infoAlert}`}
    >
      <p className={`flex items-center gap-2 ${typography.sectionDescription}`}>
        <Construction className="size-4 shrink-0" aria-hidden="true" />
        <span>
          {description} <strong className={typography.code}>{scope.code}</strong>
        </span>
      </p>
      <Link
        href={clearHref}
        className="inline-flex items-center gap-1 text-sm font-medium underline-offset-2 hover:underline"
      >
        <X className="size-3.5" aria-hidden="true" />
        Ver todos os andaimes
      </Link>
    </div>
  );
}
