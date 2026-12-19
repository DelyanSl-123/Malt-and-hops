import Link from "next/link";

export default function NoAccessPage() {
  return (
    <div className="max-w-lg rounded-2xl bg-surface p-8">
      <h1 className="font-display text-2xl font-black uppercase">Нямаш достъп</h1>
      <p className="mt-3 text-muted">Този раздел е само за администратори. Ако ти трябва, помоли админ да ти даде права.</p>
      <Link href="/admin" className="mt-6 inline-block font-bold text-accent-text underline">
        Към таблото
      </Link>
    </div>
  );
}
