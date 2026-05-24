import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "border-emerald-400/40 bg-emerald-500/20 text-emerald-200",
        warning: "border-amber-400/40 bg-amber-500/20 text-amber-200",
        danger: "border-rose-400/40 bg-rose-500/20 text-rose-200",
        neutral: "border-zinc-700 bg-zinc-800 text-zinc-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
