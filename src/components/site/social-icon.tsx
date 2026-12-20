import type { SVGProps } from "react";
import { MapPinned } from "lucide-react";
import type { SocialLink } from "@/lib/business";
import { FacebookIcon, InstagramIcon } from "./icons";

export function SocialIcon({ kind, ...props }: { kind: SocialLink["key"] } & SVGProps<SVGSVGElement>) {
  if (kind === "instagram") return <InstagramIcon {...props} />;
  if (kind === "facebook") return <FacebookIcon {...props} />;
  return <MapPinned aria-hidden className={props.className} />;
}
