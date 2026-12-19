"use client";

import { typography } from "@/lib/design-system";
import { getUploadedFilePreviewUrl } from "@/lib/upload-file";
import Image from "next/image";
import { useState } from "react";

import andcheckIcon from "../../../public/icons/andcheck-escudo.png";

type AuthenticatedCompanyBrandProps = {
  company: {
    name: string;
    logoUrl: string | null;
  } | null;
  divided?: boolean;
};

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function AuthenticatedCompanyBrand({
  company,
  divided = true,
}: AuthenticatedCompanyBrandProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const logoUrl = company?.logoUrl ?? null;
  const logoAvailable = logoUrl && failedLogoUrl !== logoUrl;
  const previewUrl = logoUrl ? getUploadedFilePreviewUrl(logoUrl) : null;

  return (
    <div
      className={`flex shrink-0 items-center gap-2.5 ${divided ? "border-r border-border pr-4" : ""}`}
    >
      {logoAvailable ? (
        // URLs de logo sao administradas por empresa e podem usar dominios distintos.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl ?? logoUrl}
          alt={`Logo ${company?.name ?? "empresa"}`}
          className="h-8 w-12 shrink-0 border bg-white object-contain p-0.5"
          onError={() => setFailedLogoUrl(logoUrl)}
        />
      ) : company ? (
        <div className={`flex size-8 shrink-0 items-center justify-center bg-primary ${typography.badgeLg} text-primary-foreground`}>
          {getInitials(company.name) || "AC"}
        </div>
      ) : (
        <Image
          src={andcheckIcon}
          alt="AndCheck"
          width={32}
          height={32}
          className="size-8 shrink-0"
        />
      )}

      <div className="min-w-0 max-w-36">
        <p className={`${typography.sectionLabel} text-muted-foreground/60`}>
          Empresa do usuário
        </p>
        <p className={`truncate ${typography.bodyStrong} text-foreground`}>
          {company?.name ?? "AndCheck"}
        </p>
      </div>
    </div>
  );
}
