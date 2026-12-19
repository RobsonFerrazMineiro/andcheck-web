"use client";

import { Check, Copy, KeyRound, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { surface, typography } from "@/lib/design-system";

export type TemporaryPasswordInfo = {
  name: string;
  email: string;
  password: string;
};

/** Mostra a senha temporária uma única vez, para quem cadastrou repassar. */
export function TemporaryPasswordDialog({
  info,
  onClose,
}: {
  info: TemporaryPasswordInfo | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useDialogFocus(dialogRef, Boolean(info), onClose);

  if (!info) return null;

  async function copy() {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function close() {
    setCopied(false);
    onClose();
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="temporary-password-title"
    >
      <div className={`w-full max-w-md overflow-hidden ${surface.dialog}`}>
        <div className={`flex items-center justify-between ${surface.modalHeaderDark}`}>
          <div className="flex items-center gap-2">
            <KeyRound className={`size-4 ${surface.onDarkIcon}`} />
            <p id="temporary-password-title" className={typography.panelTitle}>
              Senha temporária
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={close}
            className={surface.darkHeaderButton}
            aria-label="Fechar"
          >
            <X className="size-3.5" />
          </Button>
        </div>
        <div className="space-y-3 p-4">
          <div>
            <p className={`${typography.bodyStrong} text-foreground`}>{info.name}</p>
            <p className={`${typography.bodyMuted} text-muted-foreground`}>{info.email}</p>
          </div>
          <div className={`flex items-center justify-between gap-3 p-3 ${surface.mutedInset}`}>
            <code
              aria-label="Senha temporária"
              className="select-all break-all font-mono text-lg font-semibold tracking-wider text-foreground"
            >
              {info.password}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={copy}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copiada" : "Copiar"}
            </Button>
          </div>
          <p className={`${typography.bodyMuted} text-muted-foreground`}>
            Ela aparece só agora. Envie para a pessoa por um canal seguro. No
            primeiro acesso, o AndCheck pede que ela crie uma senha nova.
          </p>
        </div>
        <div className={`flex justify-end ${surface.actionFooter}`}>
          <Button type="button" size="sm" onClick={close}>
            Pronto
          </Button>
        </div>
      </div>
    </div>
  );
}
