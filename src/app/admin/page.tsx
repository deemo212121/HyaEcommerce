import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatPeso } from "@/lib/format";
import { FulfillmentBadge, PaymentBadge } from "@/components/ui/status-badge";

export const metadata = { title: "Dashboard" };

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export default async function AdminDashboard() {
  const supabase = await createClient();
  const since30 = daysAgo(30);

  const [daily, totalOrders, pendingSubs, verified, awaitingPay, toFulfil, best, lowStock, recent, customers] = await Promise.all([
    supabase.from("sales_daily").select("*").gte("day", daysAgo(90)).order("day"),
    supabase.from("orders").select("id", { count: "exact", head: true }).neq("fulfillment_status", "cancelled"),
    supabase.from("payment_submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("payment_submissions").select("id", { count: "exact", head: true }).eq("status", "approved"),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("payment_status", ["unpaid", "rejected", "balance_due"]).neq("fulfillment_status", "cancelled").is("sleeping_at", null),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("fulfillment_status", ["preparing", "ready_for_pickup"]),
    supabase.from("best_sellers").select("*").order("units", { ascending: false }).limit(6),
    supabase.from("product_variants").select("id, name, stock, products(name, id)").not("stock", "is", null).lte("stock", 5).order("stock").limit(8),
    supabase.from("orders").select("id, order_number, first_name, last_name, total, payment_status, fulfillment_status, created_at").is("sleeping_at", null).order("created_at", { ascending: false }).limit(8),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
  ]);

  const days = (daily.data ?? []) as { day: string; orders: number; collected: number }[];
  const collectedAll = days.reduce((n, d) => n + Number(d.collected), 0);
  const last30 = days.filter((d) => d.day >= since30);
  const collected30 = last30.reduce((n, d) => n + Number(d.collected), 0);
  const orders30 = last30.reduce((n, d) => n + d.orders, 0);

  // 30-day bar chart
  const series = Array.from({ length: 30 }, (_, i) => {
    const day = daysAgo(29 - i);
    return { day, value: Number(days.find((d) => d.day === day)?.collected ?? 0) };
  });
  const peak = Math.max(1, ...series.map((s) => s.value));

  const stats = [
    { label: "Collected (30 days)", value: formatPeso(collected30), sub: `${formatPeso(collectedAll)} in last 90 days` },
    { label: "Orders (30 days)", value: String(orders30), sub: `${totalOrders.count ?? 0} all-time` },
    { label: "Payments to review", value: String(pendingSubs.count ?? 0), sub: `${verified.count ?? 0} verified all-time`, href: "/admin/payments", alert: (pendingSubs.count ?? 0) > 0 },
    { label: "Awaiting payment", value: String(awaitingPay.count ?? 0), sub: "unpaid / rejected / balance", href: "/admin/orders?stage=needs_payment" },
    { label: "To fulfil", value: String(toFulfil.count ?? 0), sub: "preparing or ready", href: "/admin/orders?stage=to_ship" },
    { label: "Customer accounts", value: String(customers.count ?? 0), sub: "registered", href: "/admin/customers" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Overview</p>
        <h1 className="font-display text-3xl sm:text-4xl">Good day, Hya ✿</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => {
          const inner = (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{s.label}</p>
              <p className={`mt-2 font-display text-3xl tabular-nums ${s.alert ? "text-rose-deep" : ""}`}>{s.value}</p>
              <p className="mt-1 text-xs text-muted">{s.sub}</p>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="card p-4 transition hover:border-ink">{inner}</Link>
          ) : (
            <div key={s.label} className="card p-4">{inner}</div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl">Payments collected · last 30 days</h2>
            <span className="text-sm text-muted">peak {formatPeso(peak === 1 ? 0 : peak)}</span>
          </div>
          <div className="mt-6 flex h-40 items-end gap-1" role="img" aria-label="Daily collected payments for the last 30 days">
            {series.map((s) => (
              <div key={s.day} className="group relative flex-1">
                <div
                  className="w-full rounded-t-md bg-rose/70 transition group-hover:bg-rose-deep"
                  style={{ height: `${Math.max(2, (s.value / peak) * 160)}px` }}
                />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-cream group-hover:block">
                  {s.day.slice(5)} · {formatPeso(s.value)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-muted">
            <span>{series[0].day.slice(5)}</span>
            <span>today</span>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="font-display text-xl">Best sellers</h2>
          <ol className="mt-4 space-y-3">
            {(best.data ?? []).map((b, i) => (
              <li key={b.product_name} className="flex items-center gap-3 text-sm">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-blush font-bold text-rose-deep">{i + 1}</span>
                <span className="flex-1 truncate font-semibold">{b.product_name}</span>
                <span className="tabular-nums text-muted">{b.units} sold</span>
                <span className="w-24 text-right font-bold tabular-nums">{formatPeso(b.revenue)}</span>
              </li>
            ))}
            {(best.data ?? []).length === 0 && <p className="text-sm text-muted">No paid orders yet.</p>}
          </ol>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between p-6 pb-3">
            <h2 className="font-display text-xl">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm font-bold text-rose-deep">All orders →</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line">
                {(recent.data ?? []).map((o) => (
                  <tr key={o.id} className="hover:bg-cream/60">
                    <td className="px-6 py-3"><Link href={`/admin/orders/${o.id}`} className="font-mono font-bold hover:underline">{o.order_number}</Link></td>
                    <td className="px-3 py-3">{o.first_name} {o.last_name}</td>
                    <td className="px-3 py-3 text-muted">{formatDate(o.created_at)}</td>
                    <td className="px-3 py-3 font-semibold tabular-nums">{formatPeso(o.total)}</td>
                    <td className="px-3 py-3"><PaymentBadge status={o.payment_status} /></td>
                    <td className="px-6 py-3"><FulfillmentBadge status={o.fulfillment_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(recent.data ?? []).length === 0 && <p className="px-6 pb-6 text-sm text-muted">No orders yet.</p>}
          </div>
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">Low inventory</h2>
            <Link href="/admin/products" className="text-sm font-bold text-rose-deep">Products →</Link>
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {(lowStock.data ?? []).map((v) => {
              const p = v.products as unknown as { id: string; name: string } | null;
              return (
                <li key={v.id} className="flex items-center justify-between gap-3">
                  <Link href={`/admin/products/${p?.id}`} className="truncate hover:underline">
                    {p?.name} {v.name !== "Default" && <span className="text-muted">· {v.name}</span>}
                  </Link>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${v.stock === 0 ? "bg-danger/10 text-danger" : "bg-butter"}`}>
                    {v.stock === 0 ? "Sold out" : `${v.stock} left`}
                  </span>
                </li>
              );
            })}
            {(lowStock.data ?? []).length === 0 && <p className="text-muted">Nothing running low. Made-to-order items aren&apos;t tracked.</p>}
          </ul>
        </section>
      </div>
    </div>
  );
}
