import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { Flower } from "@/components/ui/flower";
import { AdminNav } from "./admin-nav";
import { signOut } from "../(shop)/(auth)/actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · From Hya" }, robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { profile } = await requireAdmin();
  return (
    <div className="min-h-screen bg-cream lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-paper lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/admin" className="flex items-center gap-2">
            <Flower className="h-5 w-5 text-rose" />
            <span className="font-display text-xl font-semibold">Hya Admin</span>
          </Link>
          <Link href="/" className="text-xs font-semibold text-muted hover:text-ink lg:hidden">View shop →</Link>
        </div>
        <AdminNav />
        <div className="hidden px-5 py-6 text-xs text-muted lg:block">
          <p className="truncate">{profile.email}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/" className="font-semibold hover:text-ink">View shop</Link>
            <form action={signOut}>
              <button className="font-semibold hover:text-ink">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
