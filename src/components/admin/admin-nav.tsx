"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Beer,
  CalendarDays,
  Factory,
  Images,
  LayoutDashboard,
  Mail,
  MessageSquareQuote,
  Package,
  ScrollText,
  Settings,
  Users,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { isStaticDemo } from "@/lib/base-path";
import { can, type Area, type Role } from "@/lib/roles";
import { cn } from "../ui/cn";

const ITEMS: { href: string; label: string; area: Area; icon: typeof Beer }[] = [
  { href: "/admin", label: "Табло", area: "dashboard", icon: LayoutDashboard },
  { href: "/admin/reservations", label: "Резервации", area: "reservations", icon: UtensilsCrossed },
  { href: "/admin/keg-requests", label: "Заявки за кегове", area: "kegRequests", icon: Wine },
  { href: "/admin/messages", label: "Съобщения", area: "messages", icon: Mail },
  { href: "/admin/beers", label: "Бири", area: "beers", icon: Beer },
  { href: "/admin/events", label: "Събития", area: "events", icon: CalendarDays },
  { href: "/admin/gallery", label: "Галерия", area: "gallery", icon: Images },
  { href: "/admin/reviews", label: "Отзиви", area: "reviews", icon: MessageSquareQuote },
  { href: "/admin/breweries", label: "Пивоварни", area: "breweries", icon: Factory },
  { href: "/admin/keg-packages", label: "Пакети кегове", area: "kegPackages", icon: Package },
  { href: "/admin/users", label: "Потребители", area: "users", icon: Users },
  { href: "/admin/settings", label: "Настройки", area: "settings", icon: Settings },
  { href: "/admin/audit", label: "Журнал", area: "audit", icon: ScrollText },
];

/** Pages the static GitHub Pages demo does not have (they need the server). */
const SERVER_ONLY = new Set(["/admin/audit"]);

export function AdminNav({ role, badges }: { role: Role; badges: Partial<Record<string, number>> }) {
  // Without the trailing slash the static demo adds ("/admin/beers/").
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  return (
    <nav aria-label="Админ навигация">
      <ul className="relative flex gap-1 overflow-x-auto overflow-y-hidden pb-1 lg:flex-col lg:overflow-visible">
        {ITEMS.filter((i) => can(role, i.area) && !(isStaticDemo && SERVER_ONLY.has(i.href))).map((i) => {
          const active = i.href === "/admin" ? pathname === "/admin" : pathname.startsWith(i.href);
          const badge = badges[i.href];
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition",
                  active ? "bg-accent text-on-accent" : "hover:bg-surface-2",
                )}
              >
                <i.icon className="size-4.5 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">{i.label}</span>
                {!!badge && (
                  <span className={cn("ml-auto rounded-full px-2 py-0.5 text-[11px]", active ? "bg-forest text-cream" : "bg-hot text-white")}>{badge}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
