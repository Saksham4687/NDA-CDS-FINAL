import React from "react";
import { cn } from "@/lib/utils";

interface NdacdsLogoProps {
  className?: string;
  showTagline?: boolean;
  compact?: boolean;
  fullLockup?: boolean;
}

/**
 * Official NDACDS Logo component rendering the uploaded institutional logo image.
 */
export function NdacdsLogo({
  className,
  showTagline = false,
  compact = false,
  fullLockup = false,
}: NdacdsLogoProps) {
  if (fullLockup) {
    return (
      <div
        className={cn(
          "inline-flex items-center justify-center overflow-hidden rounded-xl bg-white",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/ndacds-logo.jpg"
          alt="NDACDS – Learn Today. Lead Tomorrow. | NDA | CDS | AFCAT | CAPF | SSB | ICG"
          className="h-32 w-auto max-w-full object-contain sm:h-44 lg:h-48"
        />
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E8E3EC] bg-white p-0.5 shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/ndacds-logo.jpg"
          alt="NDACDS Logo"
          className="h-full w-full object-contain object-center"
        />
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="text-base font-extrabold tracking-tight text-[#44345D]">
            NDACDS
          </span>
          <span className="text-[11px] font-medium text-[#77717F]">
            {showTagline ? "Learn Today. Lead Tomorrow." : "Student Portal"}
          </span>
        </div>
      )}
    </div>
  );
}
