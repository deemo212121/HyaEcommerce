import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AuthCard } from "../../(auth)/auth-card";
import { NewPasswordForm } from "../../(auth)/auth-forms";

export const metadata: Metadata = { title: "Change password" };

export default async function PasswordPage() {
  await requireUser("/account/password");
  return (
    <AuthCard title="Set a new password">
      <NewPasswordForm />
    </AuthCard>
  );
}
