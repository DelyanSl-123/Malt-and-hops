import { requireArea } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { AdminPageHeader } from "@/components/admin/page-header";
import { SettingsForm } from "@/components/admin/settings-form";

export default async function SettingsPage() {
  await requireArea("settings", "/admin/settings");
  const settings = await getSettings();
  return (
    <>
      <AdminPageHeader title="Настройки" description="Информацията за бара, която се показва в целия сайт." />
      <SettingsForm settings={settings} />
    </>
  );
}
