"use client";

import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = "max-w-lg",
}: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#44345D]/35 p-3 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          "flex max-h-[92dvh] w-full flex-col rounded-2xl border border-[#E8E3EC] bg-white shadow-elevated",
          maxWidthClass
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E3EC] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#44345D] sm:text-lg">{title}</h2>
            {description && (
              <p className="mt-0.5 text-xs text-[#77717F] sm:text-sm">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#77717F] hover:bg-[#F4EFFA] hover:text-[#44345D]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
