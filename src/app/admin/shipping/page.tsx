import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";
import { getSettings } from "@/lib/catalog";
import { ZONES, type ShippingZone } from "@/lib/types";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata = { title: "Shipping" };

const DEFAULT_BANDS = [500, 1000, 3000, 4000, 5000, 6000];
const zoneKeys = ZONES.map((z) => z.key) as [ShippingZone, ...ShippingZone[]];

async function saveShippingSettings(formData: FormData) {
  "use server";
  const { user } = await assertAdmin();
  const data = {
    auto_shipping_fee: formData.get("auto_shipping_fee") === "on",
    packaging_grams: z.coerce.number().int().min(0).max(5000).parse(formData.get("packaging_grams")),
    default_item_grams: z.coerce.number().int().min(0).max(5000).parse(formData.get("default_item_grams")),
  };
  await createAdminClient().from("store_settings").update(data).eq("id", 1);
  await logActivity(user.id, "shipping.settings", "store_settings", "1", data);
  revalidatePath("/admin/shipping");
}

async function saveRates(formData: FormData) {
  "use server";
  const { user } = await assertAdmin();
  const bands = String(formData.get("bands") ?? "")
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const unique = [...new Set(bands)].slice(0, 12);
  const rows: { zone: ShippingZone; max_grams: number; fee: number }[] = [];
  for (const zone of zoneKeys) {
    for (const g of unique) {
      const raw = String(formData.get(`fee_${zone}_${g}`) ?? "").trim();
      if (raw === "") continue;
      const fee = Number(raw);
      if (Number.isFinite(fee) && fee >= 0) rows.push({ zone, max_grams: g, fee });
    }
  }
  const admin = createAdminClient();
  await admin.from("shipping_rates").delete().gte("max_grams", 0);
  if (rows.length) await admin.from("shipping_rates").insert(rows);
  await logActivity(user.id, "shipping.rates", "shipping_rates", null, { rows: rows.length });
  revalidatePath("/admin/shipping");
}

async function saveZones(formData: FormData) {
  "use server";
  const { user } = await assertAdmin();
  const admin = createAdminClient();
  const { data: current } = await admin.from("ph_provinces").select("name, zone");
  const changes = (current ?? [])
    .map((p) => ({ name: p.name, zone: String(formData.get(`zone_${p.name}`) ?? p.zone), old: p.zone }))
    .filter((p) => p.zone !== p.old && (zoneKeys as string[]).includes(p.zone));
  await Promise.all(changes.map((c) => admin.from("ph_provinces").update({ zone: c.zone }).eq("name", c.name)));
  if (changes.length) await logActivity(user.id, "shipping.zones", "ph_provinces", null, { changes: changes.map((c) => `${c.name}→${c.zone}`) });
  revalidatePath("/admin/shipping");
}

export default async function ShippingPage() {
  const supabase = await createClient();
  const [settings, rates, provinces] = await Promise.all([
    getSettings(),
    supabase.from("shipping_rates").select("*"),
    supabase.from("ph_provinces").select("name, zone").order("sort_order").order("name"),
  ]);

  if (rates.error || provinces.error) {
    return (
      <div className="card max-w-2xl p-8">
        <h1 className="font-display text-2xl">Shipping isn&apos;t set up yet</h1>
        <p className="mt-2 text-sm text-muted">
          Run <code className="rounded bg-cream px-1">supabase/migrations/3.sql</code> in Supabase → SQL Editor, then reload this page.
        </p>
      </div>
    );
  }

  const rateRows = rates.data ?? [];
  const bands = rateRows.length ? [...new Set(rateRows.map((r) => r.max_grams as number))].sort((a, b) => a - b) : DEFAULT_BANDS;
  const feeFor = (zone: string, g: number) => rateRows.find((r) => r.zone === zone && r.max_grams === g)?.fee;
  const label = (g: number, i: number) => {
    const fmt = (n: number) => (n >= 1000 ? `${n / 1000} kg` : `${n} g`);
    return i === 0 ? `up to ${fmt(g)}` : `${fmt(bands[i - 1])} – ${fmt(g)}`;
  };
  const filled = rateRows.length;

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <p className="eyebrow">Delivery</p>
        <h1 className="font-display text-3xl">J&amp;T shipping</h1>
        <p className="mt-1 text-sm text-muted">
          Shipping is added at checkout so customers pay once. Fee = rate for their province&apos;s zone and the parcel weight
          (items + packaging). Origin is always Valenzuela.
        </p>
      </div>

      {filled === 0 && (
        <p className="rounded-xl bg-butter px-4 py-3 text-sm font-semibold">
          No rates yet, so checkout still says “invoiced before dispatch”. Copy your prices from your J&amp;T receipt or the J&amp;T
          rate calculator into the table below.
        </p>
      )}

      <form action={saveRates} className="card overflow-x-auto p-6">
        <h2 className="font-display text-xl">Rate table (₱)</h2>
        <p className="mt-1 text-xs text-muted">Leave a cell empty if you don&apos;t ship that size. Heavier parcels fall back to “invoiced later”.</p>
        <table className="mt-4 w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-muted">
              <th className="pb-2 pr-3">Parcel weight</th>
              {ZONES.map((z) => <th key={z.key} className="pb-2 pr-2">{z.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {bands.map((g, i) => (
              <tr key={g}>
                <td className="py-1 pr-3 font-semibold">{label(g, i)}</td>
                {ZONES.map((z) => (
                  <td key={z.key} className="py-1 pr-2">
                    <input
                      name={`fee_${z.key}_${g}`}
                      type="number"
                      min="0"
                      step="0.01"
                      defaultValue={feeFor(z.key, g) ?? ""}
                      placeholder="—"
                      className="input w-24 py-1.5 text-sm tabular-nums"
                      aria-label={`${z.label} ${label(g, i)}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex-1">
            <label className="label" htmlFor="bands">Weight bands (grams, upper limits)</label>
            <input id="bands" name="bands" defaultValue={bands.join(", ")} className="input font-mono text-sm" />
          </div>
          <SubmitButton className="btn-primary">Save rates</SubmitButton>
        </div>
      </form>

      <form action={saveShippingSettings} className="card grid gap-4 p-6 sm:grid-cols-3">
        <h2 className="font-display text-xl sm:col-span-3">Weights</h2>
        <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-3">
          <input type="checkbox" name="auto_shipping_fee" defaultChecked={settings.auto_shipping_fee ?? true} /> Add shipping
          automatically at checkout
        </label>
        <div>
          <label className="label" htmlFor="packaging_grams">Packaging weight (g)</label>
          <input id="packaging_grams" name="packaging_grams" type="number" min="0" defaultValue={settings.packaging_grams ?? 50} className="input" />
          <p className="mt-1 text-xs text-muted">Mailer, bubble wrap, freebies.</p>
        </div>
        <div>
          <label className="label" htmlFor="default_item_grams">Default item weight (g)</label>
          <input id="default_item_grams" name="default_item_grams" type="number" min="0" defaultValue={settings.default_item_grams ?? 30} className="input" />
          <p className="mt-1 text-xs text-muted">Used when a product option has no weight set.</p>
        </div>
        <div className="flex items-end">
          <SubmitButton className="btn-primary">Save</SubmitButton>
        </div>
      </form>

      <form action={saveZones} className="card p-6">
        <details>
          <summary className="cursor-pointer font-display text-xl">Province zones</summary>
          <p className="mt-1 text-xs text-muted">
            Pre-filled by region. Change any province J&amp;T classifies differently (e.g. island areas).
          </p>
          <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {(provinces.data ?? []).map((p) => (
              <label key={p.name} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{p.name}</span>
                <select name={`zone_${p.name}`} defaultValue={p.zone} className="input w-36 py-1 text-xs">
                  {ZONES.map((z) => <option key={z.key} value={z.key}>{z.label}</option>)}
                </select>
              </label>
            ))}
          </div>
          <SubmitButton className="btn-primary mt-4">Save zones</SubmitButton>
        </details>
      </form>

    </div>
  );
}
