"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import type { StoreSettings } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/images";
import { publicImageUrl } from "@/lib/storage";
import { saveSettings, setQrPath, type SettingsState } from "./actions";

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const router = useRouter();
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const qr = publicImageUrl(settings.gcash_qr_path, "store-assets");

  async function onQr(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setQrBusy(true);
    setQrError(null);
    try {
      // QR codes need sharp edges: keep it larger and higher quality.
      const small = await compressImage(f, { maxSize: 1000, quality: 0.92 });
      const ext = small.type === "image/webp" ? "webp" : small.type === "image/png" ? "png" : "jpg";
      const path = `gcash/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from("store-assets").upload(path, small, { contentType: small.type });
      if (error) throw error;
      await setQrPath(path);
      router.refresh();
    } catch (err) {
      setQrError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setQrBusy(false);
    }
  }

  const s = settings;
  const text = (name: keyof StoreSettings, label: string, placeholder?: string) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} defaultValue={(s[name] as string) ?? ""} placeholder={placeholder} className="input" />
    </div>
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <form action={action} className="card space-y-6 p-6">
        {state.error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">{state.error}</p>}
        {state.ok && <p className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-sage-deep">Settings saved ✓</p>}

        <fieldset className="space-y-4">
          <legend className="font-display text-xl">Store</legend>
          <label className="flex items-center gap-2 rounded-xl bg-cream p-3 text-sm font-bold">
            <input type="checkbox" name="accepting_orders" defaultChecked={s.accepting_orders} /> Accepting orders (untick to pause checkout)
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("store_name", "Store name")}
            {text("instagram_handle", "Instagram handle", "fromhyaa")}
            {text("contact_email", "Contact email")}
            {text("announcement", "Announcement bar", "e.g. Shipping starts the second week of December ✿")}
          </div>
          {text("tagline", "Tagline")}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-display text-xl">GCash</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("gcash_name", "Account name", "e.g. H. de Guzman")}
            {text("gcash_number", "GCash number", "09XX XXX XXXX")}
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="font-display text-xl">Delivery</legend>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="shipping_enabled" defaultChecked={s.shipping_enabled} /> Offer J&amp;T shipping</label>
          {text("shipping_details", "Shipping note shown at checkout")}
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="pickup_enabled" defaultChecked={s.pickup_enabled} /> Offer pick-up</label>
          {text("pickup_details", "Pick-up details (place, date, time)", "e.g. PlannerCon Table 216 on Nov 29")}
        </fieldset>

        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save settings"}</button>
      </form>

      <section className="card h-fit p-6">
        <h2 className="font-display text-xl">GCash QR code</h2>
        <p className="mt-1 text-xs text-muted">Shown to customers on their order page.</p>
        <div className="relative mt-4 aspect-square overflow-hidden rounded-2xl border border-line bg-white">
          {qr ? <Image src={qr} alt="GCash QR" fill sizes="320px" className="object-contain p-2" /> : <div className="grid h-full place-items-center text-sm text-muted">No QR yet</div>}
        </div>
        <label className="btn-ghost mt-4 w-full cursor-pointer">
          {qrBusy ? "Uploading…" : qr ? "Replace QR" : "Upload QR"}
          <input type="file" accept="image/*" className="sr-only" onChange={onQr} disabled={qrBusy} />
        </label>
        {qrError && <p className="mt-2 text-xs font-semibold text-danger">{qrError}</p>}
      </section>
    </div>
  );
}
