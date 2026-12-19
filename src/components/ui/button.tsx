import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "./cn";

type Variant = "primary" | "outline" | "cream" | "ghost" | "dark";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-extrabold uppercase tracking-[0.08em] transition duration-200 disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:brightness-110 active:scale-[0.98] shadow-[0_8px_24px_-12px_rgba(200,155,80,0.7)]",
  outline: "border-[1.5px] border-current hover:bg-current/10",
  cream: "bg-cream text-forest hover:bg-white",
  ghost: "text-fg hover:text-accent-text",
  dark: "bg-forest text-cream hover:bg-bottle",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-5 text-[11px]",
  md: "h-12 px-6 text-xs",
  lg: "h-14 px-8 text-sm",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type CommonProps = { variant?: Variant; size?: Size; arrow?: boolean; children: ReactNode; className?: string };

export function Button({ variant, size, arrow, children, className, ...rest }: CommonProps & ComponentProps<"button">) {
  return (
    <button className={buttonClass(variant, size, className)} {...rest}>
      {children}
      {arrow && <ArrowRight aria-hidden className="size-4" />}
    </button>
  );
}

export function LinkButton({ variant, size, arrow, children, className, ...rest }: CommonProps & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {children}
      {arrow && <ArrowRight aria-hidden className="size-4" />}
    </Link>
  );
}
