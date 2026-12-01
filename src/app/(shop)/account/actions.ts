"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { ok?: boolean; error?: string };

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const schema = z.object({
  first_name: opt(80),
  last_name: opt(80),
  nickname: opt(60),
  phone: opt(20),
  instagram: opt(60).transform((v) => (v ? v.replace(/^@/, "") : v)),
  address_line1: opt(200),
  address_line2: opt(200),
  city: opt(80),
  province: opt(80),
  postal_code: opt(10),
});

export async function updateProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please sign in again." };
  // RLS restricts this to the user's own row; the role column is guarded by a trigger.
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", auth.user.id);
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/account");
  return { ok: true };
}
