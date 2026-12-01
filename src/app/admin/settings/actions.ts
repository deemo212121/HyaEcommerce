"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";

export type SettingsState = { ok?: boolean; error?: string };

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const schema = z.object({
  store_name: z.string().trim().min(1).max(60),
  tagline: opt(200),
  announcement: opt(200),
  gcash_name: opt(80),
  gcash_number: opt(20),
  pickup_details: opt(300),
  shipping_details: opt(300),
  instagram_handle: opt(40).transform((v) => (v ? v.replace(/^@/, "") : v)),
  contact_email: opt(120),
  accepting_orders: z.boolean(),
  pickup_enabled: z.boolean(),
  shipping_enabled: z.boolean(),
});

export async function saveSettings(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const { user } = await assertAdmin();
  const parsed = schema.safeParse({
    ...Object.fromEntries(formData),
    accepting_orders: formData.get("accepting_orders") === "on",
    pickup_enabled: formData.get("pickup_enabled") === "on",
    shipping_enabled: formData.get("shipping_enabled") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!parsed.data.pickup_enabled && !parsed.data.shipping_enabled) return { error: "Enable at least one delivery option." };
  const admin = createAdminClient();
  const { error } = await admin.from("store_settings").update(parsed.data).eq("id", 1);
  if (error) return { error: error.message };
  await logActivity(user.id, "settings.update", "store_settings", "1", parsed.data);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setQrPath(path: string) {
  const { user } = await assertAdmin();
  const clean = z.string().regex(/^gcash\/[\w-]+\.(webp|png|jpg)$/).parse(path);
  const admin = createAdminClient();
  const { data: old } = await admin.from("store_settings").select("gcash_qr_path").eq("id", 1).single();
  await admin.from("store_settings").update({ gcash_qr_path: clean }).eq("id", 1);
  if (old?.gcash_qr_path && old.gcash_qr_path !== clean) await admin.storage.from("store-assets").remove([old.gcash_qr_path]);
  await logActivity(user.id, "settings.gcash_qr", "store_settings", "1");
  revalidatePath("/", "layout");
}
