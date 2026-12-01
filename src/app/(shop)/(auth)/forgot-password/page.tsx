import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "../auth-card";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset your password"
      subtitle="We'll email you a link to set a new one."
      footer={<Link href="/login" className="font-bold text-rose-deep underline underline-offset-4">Back to sign in</Link>}
    >
      <ForgotForm />
    </AuthCard>
  );
}
