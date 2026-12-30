import { Barrel, Beer, Camera, Guitar, Hop, MapPin, Users, type LucideIcon } from "lucide-react";
import type { Tone } from "./wave";

/** Each page keeps its own colour in the menu: the same tone as its hero. */
export const NAV: readonly { href: string; label: string; tone: Tone; icon: LucideIcon }[] = [
  { href: "/beers", label: "Бири", tone: "amber", icon: Beer },
  { href: "/breweries", label: "Пивоварни", tone: "copper", icon: Hop },
  { href: "/events", label: "Събития", tone: "red", icon: Guitar },
  { href: "/kegs", label: "Кегове", tone: "stout", icon: Barrel },
  { href: "/gallery", label: "Галерия", tone: "hop", icon: Camera },
  { href: "/about", label: "За нас", tone: "leaf", icon: Users },
  { href: "/contact", label: "Контакт", tone: "bottle", icon: MapPin },
];
