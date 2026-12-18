import type { ReactNode } from "react";
import { cn } from "./cn";

export function SectionHeading({
  eyebrow,
  title,
  action,
  as: As = "h2",
  size = "l",
  className,
  id,
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2";
  size?: "xl" | "l";
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <As id={id} className={size === "xl" ? "display-xl" : "display-l"}>
          {title}
        </As>
      </div>
      {action}
    </div>
  );
}
