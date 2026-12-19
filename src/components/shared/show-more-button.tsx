import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { typography } from "@/lib/design-system";

export function ShowMoreButton({
  shown,
  total,
  hasMore,
  onShowMore,
}: {
  shown: number;
  total: number;
  hasMore: boolean;
  onShowMore: () => void;
}) {
  if (!hasMore) return null;

  return (
    <div className="flex flex-col items-center gap-1.5 py-3">
      <Button type="button" variant="outline" size="sm" onClick={onShowMore}>
        <ChevronDown className="size-3.5" />
        Mostrar mais
      </Button>
      <p className={`${typography.panelSubtitle} text-muted-foreground`}>
        Mostrando {shown} de {total}
      </p>
    </div>
  );
}
