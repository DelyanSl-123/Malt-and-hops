import { requireArea } from "@/lib/auth";
import { listKegRequests, listResource } from "@/lib/admin/repo";
import { packageLabels } from "@/lib/admin/form-initial";
import { KegRequestsView } from "@/components/admin/views/keg-requests";

export default async function KegRequestsPage() {
  await requireArea("kegRequests", "/admin/keg-requests");
  const [rows, packages] = await Promise.all([listKegRequests(), listResource("keg-packages")]);
  return <KegRequestsView rows={rows} packages={packageLabels(packages)} />;
}
