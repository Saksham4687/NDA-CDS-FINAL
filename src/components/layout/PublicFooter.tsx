import React from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";

export function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E8E3EC] bg-[#F7F6F8]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <NdacdsLogo showTagline />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#77717F]">
              NDACDS Student Portal is the digital examination and AI-powered MCQ
              practice platform for NDA, CDS, AFCAT, CAPF, SSB, and ICG aspirants.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#44345D]">Portal Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#77717F]">
              <li>
                <Link href="/#about" className="hover:text-[#8064A2]">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/updates" className="hover:text-[#8064A2]">
                  Latest Updates
                </Link>
              </li>
              <li>
                <Link href="/practice" className="hover:text-[#8064A2]">
                  Practice Tests
                </Link>
              </li>
              <li>
                <Link href="/pyq" className="hover:text-[#8064A2]">
                  Previous Year Questions (PYQ)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[#44345D]">Institution & Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-[#77717F]">
              <li>
                <a
                  href="https://ndacds.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[#8064A2]"
                >
                  Main Website: ndacds.com
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a
                  href="https://ndacds.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#8064A2]"
                >
                  Contact Support
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#8064A2]">
                  Student Portal Login
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-[#8064A2]">
                  Administrator Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[#E8E3EC] pt-6 text-xs text-[#77717F] sm:flex-row">
          <p>© {year} NDACDS. All rights reserved.</p>
          <p>
            Designed &amp; Developed by{" "}
            <a
              href="https://rivexta.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#44345D] hover:text-[#8064A2]"
            >
              Rivexta Technologies
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
