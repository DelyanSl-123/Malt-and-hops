import Image from "next/image";
import type { ReactNode } from "react";

export function AuthShell({ title, eyebrow, children, aside }: { title: string; eyebrow: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="container-site grid gap-10 pb-24 pt-10 md:pt-14 lg:grid-cols-2 lg:gap-16">
      <div className="relative isolate hidden min-h-[560px] overflow-hidden rounded-[var(--radius-panel)] bg-black lg:block">
        <Image src="/images/bartender.webp" alt="" fill sizes="50vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-cream">{aside}</div>
      </div>
      <div className="mx-auto w-full max-w-md lg:pt-10">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h1 className="display-l">{title}</h1>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
