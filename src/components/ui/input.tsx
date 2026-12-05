import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-[#E8E3EC] bg-white px-3 py-2 text-sm text-[#44345D] placeholder:text-[#77717F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064A2] focus-visible:border-[#8064A2] disabled:cursor-not-allowed disabled:bg-[#F7F6F8] disabled:opacity-60",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[90px] w-full rounded-lg border border-[#E8E3EC] bg-white px-3 py-2 text-sm text-[#44345D] placeholder:text-[#77717F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064A2] focus-visible:border-[#8064A2] disabled:cursor-not-allowed disabled:bg-[#F7F6F8] disabled:opacity-60",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      className={cn(
        "flex h-10 w-full rounded-lg border border-[#E8E3EC] bg-white px-3 py-2 text-sm text-[#44345D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064A2] focus-visible:border-[#8064A2] disabled:cursor-not-allowed disabled:bg-[#F7F6F8] disabled:opacity-60",
        className
      )}
      ref={ref}
      {...props}
    >
      {children}
    </select>
  );
});
Select.displayName = "Select";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn("text-sm font-medium text-[#44345D] leading-none", className)}
    {...props}
  />
));
Label.displayName = "Label";
