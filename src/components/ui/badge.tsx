import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#EDE4F7] text-[#44345D] border border-[#E8E3EC]",
        purple: "bg-[#8064A2] text-white",
        soft: "bg-[#F4EFFA] text-[#8064A2] border border-[#E8E3EC]",
        neutral: "bg-[#F7F6F8] text-[#77717F] border border-[#E8E3EC]",
        success: "bg-[#6D9B79]/15 text-[#44345D] border border-[#6D9B79]/40",
        warning: "bg-[#D9A441]/15 text-[#44345D] border border-[#D9A441]/40",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
