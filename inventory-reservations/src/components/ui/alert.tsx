import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("w-full rounded-lg border p-3 text-sm", {
  variants: {
    variant: {
      default: "border-zinc-700 bg-zinc-900 text-zinc-100",
      error: "border-rose-500/40 bg-rose-500/10 text-rose-100",
      success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-100",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export function Alert({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div className={cn(alertVariants({ variant }), className)} {...props} />;
}
