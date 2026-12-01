// Creates (or promotes) an admin account.
// Usage: npm run create-admin -- you@example.com
// A strong random password is printed once. It is not saved anywhere.
// Change it any time via /forgot-password or /account/password.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage: npm run create-admin -- you@example.com");
  process.exit(1);
}

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const password = Array.from(randomBytes(16), (b) => alphabet[b % alphabet.length])
  .join("")
  .replace(/(.{4})(?!$)/g, "$1-");

let userId;
let created = false;
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (data?.user) {
  userId = data.user.id;
  created = true;
} else if (error && /already/i.test(error.message)) {
  // Existing account: just promote it, keep its password.
  const { data: profile } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
  userId = profile?.id;
} else {
  console.error("Could not create user:", error?.message);
  process.exit(1);
}
if (!userId) {
  console.error("No profile found for", email);
  process.exit(1);
}

const { error: roleErr } = await db.from("profiles").update({ role: "admin" }).eq("id", userId);
if (roleErr) {
  console.error("Could not set admin role:", roleErr.message);
  process.exit(1);
}

console.log(`\n✓ ${email} is now an admin.`);
if (created) {
  console.log(`  Temporary password: ${password}`);
  console.log("  Sign in at /login, then change it at /account/password.\n");
} else {
  console.log("  Existing account promoted. Sign in with its current password.\n");
}
