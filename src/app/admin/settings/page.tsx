import { getSettings } from "@/lib/catalog";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Store settings" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Setup</p>
        <h1 className="font-display text-3xl">Store settings</h1>
      </div>
      <SettingsForm settings={settings} />
    </div>
  );
}
