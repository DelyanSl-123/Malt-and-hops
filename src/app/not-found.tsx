import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg p-6 text-center text-fg">
      <div>
        <p className="font-display text-[clamp(6rem,20vw,12rem)] font-black leading-none text-accent">404</p>
        <h1 className="heading mt-2 text-3xl">Тази страница я изпихме.</h1>
        <p className="mt-3 text-muted">Или никога не е съществувала. Хмелко не помни.</p>
        <Link href="/" className={buttonClass("primary", "md", "mt-8")}>
          Към началото
        </Link>
      </div>
    </main>
  );
}
