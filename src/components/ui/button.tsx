import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064A2] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[#8064A2] text-white hover:bg-[#44345D] shadow-sm",
        secondary:
          "bg-[#EDE4F7] text-[#44345D] hover:bg-[#E2D4F2] border border-[#E8E3EC]",
        outline:
          "border border-[#E8E3EC] bg-white text-[#44345D] hover:bg-[#F4EFFA] hover:border-[#8064A2]",
        ghost: "text-[#44345D] hover:bg-[#F4EFFA]",
        soft: "bg-[#F4EFFA] text-[#44345D] hover:bg-[#EDE4F7]",
        warning:
          "bg-[#D9A441]/15 text-[#44345D] border border-[#D9A441]/40 hover:bg-[#D9A441]/25",
        danger:
          "bg-[#44345D] text-white hover:bg-[#312445]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
