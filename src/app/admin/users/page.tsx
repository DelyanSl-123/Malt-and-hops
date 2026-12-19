import { requireArea } from "@/lib/auth";
import { listUsers } from "@/lib/admin/repo";
import { formatDateLong } from "@/lib/format";
import { AdminPageHeader } from "@/components/admin/page-header";
import { RoleSelect } from "@/components/admin/role-select";

export default async function UsersPage() {
  const me = await requireArea("users", "/admin/users");
  const users = await listUsers();
  return (
    <>
      <AdminPageHeader
        title="Потребители"
        description="Всеки се регистрира като Клиент. Тук даваш роля Служител или Админ на хората от екипа."
      />
      <div className="mb-5 grid gap-3 text-sm md:grid-cols-3">
        <p className="rounded-xl bg-surface p-4"><strong>Админ</strong> – всичко, включително потребители, настройки, пивоварни и пакети кегове.</p>
        <p className="rounded-xl bg-surface p-4"><strong>Служител</strong> – резервации, кегове, съобщения, бири, събития и галерия. Не може да трие.</p>
        <p className="rounded-xl bg-surface p-4"><strong>Клиент</strong> – вижда само своите резервации и заявки в „Моят профил“.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-surface">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              <th className="px-4 py-3">Име</th>
              <th className="px-4 py-3">Имейл</th>
              <th className="px-4 py-3">Телефон</th>
              <th className="px-4 py-3">Регистриран</th>
              <th className="px-4 py-3">Роля</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-3 font-bold">
                  {u.full_name || "—"} {u.id === me.id && <span className="text-xs font-normal text-muted">(ти)</span>}
                </td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.phone || "—"}</td>
                <td className="px-4 py-3 text-muted">{formatDateLong(u.created_at)}</td>
                <td className="px-4 py-3">
                  <RoleSelect id={u.id} role={u.role} disabled={u.id === me.id} name={u.full_name || u.email} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
