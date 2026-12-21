import type { ComponentProps } from "react";
import { cn } from "./cn";

export function chipClass(active = false, className?: string) {
  return cn(
    "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[11px] font-extrabold uppercase tracking-[0.1em] transition disabled:cursor-not-allowed disabled:bg-transparent disabled:text-muted disabled:line-through disabled:opacity-50 disabled:ring-1 disabled:ring-inset disabled:ring-surface-2",
    active ? "bg-accent text-on-accent" : "bg-surface-2/70 text-fg hover:bg-surface-2",
    className,
  );
}

export function Chip({ active, className, ...rest }: { active?: boolean } & ComponentProps<"button">) {
  return <button type="button" aria-pressed={active} className={chipClass(active, className)} {...rest} />;
}

export function Tag({ className, ...rest }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center rounded-full bg-surface-2 px-3.5 text-[11px] font-extrabold tracking-[0.08em] text-fg",
        className,
      )}
      {...rest}
    />
  );
}
