import { requireArea } from "@/lib/auth";
import { listUsers } from "@/lib/admin/repo";
import { UsersView } from "@/components/admin/views/users";

export default async function UsersPage() {
  const me = await requireArea("users", "/admin/users");
  return <UsersView users={await listUsers()} meId={me.id} />;
}
