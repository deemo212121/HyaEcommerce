import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatPeso } from "@/lib/format";

export const metadata = { title: "Customers" };

type Agg = { key: string; name: string; email: string; instagram: string | null; phone: string; orders: number; spent: number; last: string; accountId: string | null };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").toLowerCase().trim();
  const admin = createAdminClient();

  const [{ data: profiles }, { data: orders }] = await Promise.all([
    admin.from("profiles").select("id, email, first_name, last_name, instagram, phone, role, created_at").order("created_at", { ascending: false }),
    admin.from("orders").select("customer_id, email, first_name, last_name, instagram, phone, amount_paid, created_at, fulfillment_status").order("created_at", { ascending: false }).limit(5000),
  ]);

  // Group orders by account (if any) or by email for guests.
  const map = new Map<string, Agg>();
  for (const o of orders ?? []) {
    const key = o.customer_id ?? `guest:${o.email.toLowerCase()}`;
    const a = map.get(key) ?? {
      key,
      name: `${o.first_name} ${o.last_name}`,
      email: o.email,
      instagram: o.instagram,
      phone: o.phone,
      orders: 0,
      spent: 0,
      last: o.created_at,
      accountId: o.customer_id,
    };
    if (o.fulfillment_status !== "cancelled") a.orders += 1;
    a.spent += Number(o.amount_paid);
    map.set(key, a);
  }
  for (const p of profiles ?? []) {
    if (p.role === "admin" || map.has(p.id)) continue;
    map.set(p.id, {
      key: p.id,
      name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "—",
      email: p.email ?? "",
      instagram: p.instagram,
      phone: p.phone ?? "",
      orders: 0,
      spent: 0,
      last: p.created_at,
      accountId: p.id,
    });
  }
  let rows = [...map.values()].sort((a, b) => b.spent - a.spent || b.last.localeCompare(a.last));
  if (q) rows = rows.filter((r) => `${r.name} ${r.email} ${r.instagram ?? ""} ${r.phone}`.toLowerCase().includes(q));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">People</p>
          <h1 className="font-display text-3xl">Customers</h1>
          <p className="text-sm text-muted">{rows.length} customers · {(profiles ?? []).filter((p) => p.role === "customer").length} with accounts</p>
        </div>
        <form action="/admin/customers">
          <input name="q" defaultValue={q} placeholder="Search name, email, IG" className="input w-64 py-2" />
        </form>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3">Customer</th>
              <th className="px-3 py-3">Contact</th>
              <th className="px-3 py-3">Type</th>
              <th className="px-3 py-3">Orders</th>
              <th className="px-3 py-3">Paid</th>
              <th className="px-5 py-3">Last seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.key} className="hover:bg-cream/60">
                <td className="px-5 py-3">
                  <Link href={`/admin/orders?q=${encodeURIComponent(r.email)}`} className="font-semibold hover:underline">{r.name}</Link>
                  <p className="text-xs text-muted">{r.email}</p>
                </td>
                <td className="px-3 py-3 text-xs">
                  {r.phone && <p>{r.phone}</p>}
                  {r.instagram && (
                    <a href={`https://instagram.com/${r.instagram}`} target="_blank" rel="noreferrer" className="text-rose-deep hover:underline">@{r.instagram}</a>
                  )}
                </td>
                <td className="px-3 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.accountId ? "bg-mint text-sage-deep" : "bg-line/70 text-muted"}`}>
                    {r.accountId ? "Account" : "Guest"}
                  </span>
                </td>
                <td className="px-3 py-3 tabular-nums">{r.orders}</td>
                <td className="px-3 py-3 font-semibold tabular-nums">{formatPeso(r.spent)}</td>
                <td className="px-5 py-3 text-muted">{formatDate(r.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-8 text-center text-muted">No customers yet.</p>}
      </div>
    </div>
  );
}
