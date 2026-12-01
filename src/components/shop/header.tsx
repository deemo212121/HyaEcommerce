import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { Flower } from "@/components/ui/flower";
import { CartButton } from "./cart-button";
import { MobileMenu } from "./mobile-menu";

const NAV = [
  { href: "/shop", label: "Shop all" },
  { href: "/shop?category=sticker-sheet", label: "Stickers" },
  { href: "/shop?category=washi-tape", label: "Washi" },
  { href: "/shop?category=memos-paper", label: "Memos & paper" },
  { href: "/help", label: "How to order" },
];

async function getOrderBadge(userId: string | undefined, isAdmin: boolean) {
  if (!userId) return null;
  const supabase = await createClient();
  if (isAdmin) {
    const { count } = await supabase
      .from("payment_submissions")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    return { href: "/admin/payments", label: "Payments", count: count ?? 0, alert: (count ?? 0) > 0 };
  }
  const { data } = await supabase
    .from("orders")
    .select("payment_status")
    .eq("customer_id", userId)
    .is("sleeping_at", null)
    .not("fulfillment_status", "in", "(completed,cancelled)");
  const active = data ?? [];
  const needsPayment = active.some((o) => ["unpaid", "rejected", "balance_due"].includes(o.payment_status));
  return { href: "/account", label: "Orders", count: active.length, alert: needsPayment };
}

export async function Header() {
  const [{ user, profile }, settings] = await Promise.all([getSession(), getSettings()]);
  const isAdmin = profile?.role === "admin";
  const accountHref = user ? (isAdmin ? "/admin" : "/account") : "/login";
  const accountLabel = user ? (isAdmin ? "Admin" : "Account") : "Sign in";
  const orders = await getOrderBadge(user?.id, isAdmin);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/90 backdrop-blur">
      {settings.announcement && (
        <div className="bg-ink px-4 py-2 text-center text-xs font-semibold tracking-wide text-cream">
          {settings.announcement}
        </div>
      )}
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <MobileMenu nav={NAV} accountHref={accountHref} accountLabel={accountLabel} />
        <Link href="/" className="flex items-center gap-2 text-ink">
          <Flower className="h-6 w-6 text-rose" />
          <span className="font-display text-2xl font-semibold tracking-tight">From Hya</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-6 text-sm font-semibold text-ink/80 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="transition hover:text-rose-deep">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <form action="/shop" className="hidden lg:block">
            <input
              name="q"
              type="search"
              placeholder="Search little things…"
              aria-label="Search products"
              className="w-52 rounded-full border border-line bg-paper px-4 py-2 text-sm outline-none focus:border-rose-deep"
            />
          </form>
          <Link href={accountHref} className="hidden rounded-full px-3 py-2 text-sm font-semibold hover:bg-paper sm:block">
            {accountLabel}
          </Link>
          {orders ? (
            <Link
              href={orders.href}
              className="relative inline-flex h-10 items-center gap-2 rounded-full border border-line bg-paper px-3.5 text-sm font-bold text-ink transition hover:border-ink"
              aria-label={`${orders.label}: ${orders.count}${orders.alert ? ", needs attention" : ""}`}
              title={orders.alert ? (isAdmin ? "Payments waiting for review" : "An order needs payment") : undefined}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="5" y="4" width="14" height="17" rx="2" />
                <path d="M9 9h6M9 13h6M9 17h3" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">{orders.label}</span>
              <span className="tabular-nums">{orders.count}</span>
              {orders.alert && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-cream bg-rose-deep" />}
            </Link>
          ) : (
            <Link
              href="/track"
              className="inline-flex h-10 items-center rounded-full border border-line bg-paper px-3.5 text-sm font-bold text-ink transition hover:border-ink"
            >
              Track
            </Link>
          )}
          <CartButton />
        </div>
      </div>
    </header>
  );
}
