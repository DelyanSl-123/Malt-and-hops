import { requireArea } from "@/lib/auth";
import { listMessages } from "@/lib/admin/repo";
import { MessagesView } from "@/components/admin/views/messages";

export default async function MessagesPage() {
  await requireArea("messages", "/admin/messages");
  return <MessagesView rows={await listMessages()} />;
}
