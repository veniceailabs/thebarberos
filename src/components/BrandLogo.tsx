"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTenantSkin } from "@/components/TenantSkinProvider";

type BrandLogoProps = {
  href?: string;
  size?: number;
  showWordmark?: boolean;
  className?: string;
};

export function BrandLogo({
  href = "/",
  size = 68,
  showWordmark = true,
  className = "",
}: BrandLogoProps) {
  const [logoErrored, setLogoErrored] = useState(false);
  const { theme } = useTenantSkin();
  const logoSrc =
    theme.logoUrl === "/hom-logo.png" ? "/hom-logo.svg" : theme.logoUrl || "/hom-logo.svg";
  const shouldUseImage = Boolean(logoSrc && logoSrc !== "/hom-logo.svg" && !logoErrored);

  const logo = (
    <div className="relative inline-flex">
      {shouldUseImage ? (
        <Image
          src={logoSrc}
          alt="Barber OS logo"
          width={size}
          height={size}
          className="h-auto w-auto object-contain"
          onError={() => setLogoErrored(true)}
        />
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 144 144"
          role="img"
          aria-label="Barber OS logo"
          className="h-auto w-auto"
        >
          <defs>
            <linearGradient id="hom-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F3D98A" />
              <stop offset="35%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#9D7920" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="142" height="142" rx="24" fill="#0A0A0A" stroke="url(#hom-gold)" />
          <circle cx="72" cy="72" r="50" fill="none" stroke="url(#hom-gold)" strokeWidth="4" />
          <text
            x="72"
            y="82"
            textAnchor="middle"
            fontFamily="var(--font-body), ui-sans-serif, system-ui, sans-serif"
            fontWeight="700"
            fontSize="26"
            fill="url(#hom-gold)"
            letterSpacing="1"
          >
            B.O.S.
          </text>
        </svg>
      )}
    </div>
  );

  return (
    <Link href={href} className={`inline-flex items-center gap-3 ${className}`}>
      {logo}
      {showWordmark ? (
        <div className="leading-tight">
          <div className="font-sans text-[11px] uppercase tracking-[0.2em] text-master-gold">
            B.O.S.
          </div>
          <div className="text-sm text-crisp-white sm:text-base">Barber OS</div>
        </div>
      ) : null}
    </Link>
  );
}
