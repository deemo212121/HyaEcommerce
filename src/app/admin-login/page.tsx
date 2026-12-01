import type { Metadata } from "next";
import Link from "next/link";
import { Flower } from "@/components/ui/flower";
import { AdminLoginForm } from "./admin-login-form";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin-login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="card p-8">
          <div className="flex items-center gap-2">
            <Flower className="h-6 w-6 text-rose" />
            <span className="font-display text-xl font-semibold">Hya Admin</span>
          </div>
          <h1 className="mt-5 font-display text-2xl">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Use your admin username (or email).</p>
          <div className="mt-6">
            <AdminLoginForm next={next} />
          </div>
        </div>
        <p className="mt-5 text-center text-sm text-muted">
          <Link href="/" className="hover:text-ink">← Back to the shop</Link>
        </p>
      </div>
    </main>
  );
}
