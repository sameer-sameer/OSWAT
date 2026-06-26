import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-neon-blue/20 text-neon-blue border border-neon-blue/40",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-red-500/20 text-red-400 border border-red-500/40",
        success: "bg-green-500/20 text-green-400 border border-green-500/40",
        warning: "bg-yellow-500/20 text-yellow-400 border border-yellow-500/40",
        outline: "border border-white/10 text-foreground",
        purple: "bg-purple-500/20 text-purple-400 border border-purple-500/40",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
