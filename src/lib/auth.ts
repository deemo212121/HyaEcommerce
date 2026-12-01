import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Current user + profile for this request (deduplicated per render). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single<Profile>();
  return { user: data.user, profile };
});

export async function requireUser(next = "/account") {
  const session = await getSession();
  if (!session.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session as { user: NonNullable<typeof session.user>; profile: Profile | null };
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session.user) redirect("/admin-login?next=/admin");
  if (session.profile?.role !== "admin") redirect("/admin-login");
  return session as { user: NonNullable<typeof session.user>; profile: Profile };
}

/** For server actions: throws instead of redirecting. */
export async function assertAdmin() {
  const session = await getSession();
  if (!session.user || session.profile?.role !== "admin") throw new Error("Not authorised");
  return session as { user: NonNullable<typeof session.user>; profile: Profile };
}
