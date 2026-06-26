import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[100px] w-full rounded-lg border border-white/10 bg-background/40 backdrop-blur-md px-4 py-3 text-sm transition-all",
          "placeholder:text-muted-foreground/70",
          "focus-visible:outline-none focus-visible:border-neon-blue/60 focus-visible:ring-2 focus-visible:ring-neon-blue/20",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
