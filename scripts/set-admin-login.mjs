// Give an admin a username (and optionally a new password).
// Usage: npm run set-admin-login -- <email> <username> [password]
// The password is not stored anywhere by this script.
import { createClient } from "@supabase/supabase-js";

const [email, usernameRaw, password] = process.argv.slice(2);
const username = (usernameRaw ?? "").trim().toLowerCase();
if (!email || !/^[a-z0-9_.]{3,30}$/.test(username)) {
  console.error("Usage: npm run set-admin-login -- <email> <username> [password]");
  console.error("Username: 3–30 chars, lowercase letters, numbers, _ or .");
  process.exit(1);
}
if (password !== undefined && password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const { data: profile, error } = await db
  .from("profiles")
  .select("id, role")
  .eq("email", email.trim().toLowerCase())
  .maybeSingle();
if (error || !profile) {
  console.error("No account with that email.", error?.message ?? "");
  process.exit(1);
}

const { error: upErr } = await db.from("profiles").update({ username, role: "admin" }).eq("id", profile.id);
if (upErr) {
  console.error("Could not set username:", upErr.message);
  process.exit(1);
}
if (password) {
  const { error: pwErr } = await db.auth.admin.updateUserById(profile.id, { password });
  if (pwErr) {
    console.error("Could not set password:", pwErr.message);
    process.exit(1);
  }
}
console.log(`✓ Admin can now sign in at /admin-login with username "${username}"${password ? " and the new password" : ""}.`);
