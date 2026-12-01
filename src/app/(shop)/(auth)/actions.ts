"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type AuthState = { error?: string; message?: string };

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}

async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return process.env.NEXT_PUBLIC_SITE_URL ?? (host ? `${proto}://${host}` : "http://localhost:3000");
}

/** Accepts an email or a username. Usernames are resolved to the account email on the server. */
async function resolveLoginEmail(identifier: string) {
  if (identifier.includes("@")) return identifier;
  const username = identifier.toLowerCase();
  if (!/^[a-z0-9_.]{3,30}$/.test(username)) return null;
  const { data } = await createAdminClient().from("profiles").select("email").eq("username", username).maybeSingle();
  return data?.email ?? null;
}

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const identifier = String(formData.get("identifier") ?? formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fail = { error: "Wrong email/username or password." };
  if (!identifier || !password) return { error: "Enter your email or username and password." };

  const email = await resolveLoginEmail(identifier);
  if (!email) return fail;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return error.message === "Email not confirmed" ? { error: "Please confirm your email first — check your inbox." } : fail;

  // Admins land in the dashboard unless they were heading somewhere specific.
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  const next = formData.get("next");
  if (profile?.role === "admin" && !(typeof next === "string" && next.startsWith("/"))) redirect("/admin");
  redirect(safeNext(next));
}

const signUpSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(80),
  last_name: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, first_name, last_name } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { first_name, last_name },
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=/account`,
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect(safeNext(formData.get("next")));
  return { message: "Almost there! Check your inbox to confirm your email, then sign in." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/callback?next=/account/password`,
  });
  // Same message either way so emails can't be enumerated.
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { message: "Password updated ♡" };
}
