import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "../auth-card";
import { SignupForm } from "../auth-forms";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <AuthCard
      title="Create your account"
      subtitle="Save your details, track every order, and check out in seconds."
      footer={
        <>
          Already have one?{" "}
          <Link href="/login" className="font-bold text-rose-deep underline underline-offset-4">Sign in</Link>
        </>
      }
    >
      <SignupForm next={next} />
    </AuthCard>
  );
}
