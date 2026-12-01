import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { applyOrderFilters, parseOrderFilters } from "@/lib/admin-orders";
import { FULFILLMENT_LABEL, PAYMENT_LABEL, formatDate, formatPeso } from "@/lib/format";
import { FulfillmentBadge, PaymentBadge, SleepingBadge } from "@/components/ui/status-badge";
import { runSleepJobNow } from "./actions";

export const metadata = { title: "Orders" };
const PAGE_SIZE = 25;

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const f = parseOrderFilters(sp);
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, order_number, first_name, last_name, email, delivery_method, total, amount_paid, payment_status, fulfillment_status, is_preorder, created_at, sleeping_at, order_items(quantity)", { count: "exact" });
  query = applyOrderFilters(query, f);
  const { data: orders, count } = await query
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v && k !== "page") params.set(k, v);
  const pageHref = (p: number) => `/admin/orders?${new URLSearchParams({ ...Object.fromEntries(params), page: String(p) })}`;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Sales</p>
          <h1 className="font-display text-3xl">{f.sleeping ? "Sleeping orders" : "Orders"}</h1>
          <p className="text-sm text-muted">{count ?? 0} matching</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={f.sleeping ? "/admin/orders" : "/admin/orders?sleeping=1"} className="btn-ghost">
            {f.sleeping ? "← Active orders" : "☾ Sleeping history"}
          </Link>
          <a href={`/admin/orders/export?${params}`} className="btn-primary">Export CSV</a>
        </div>
      </div>

      {!f.sleeping && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {[
            ["", "All active"],
            ["needs_payment", "Needs payment"],
            ["to_ship", "Paid · to ship / hand over"],
            ["in_transit", "Shipped / ready"],
          ].map(([key, label]) => (
            <Link key={key} href={key ? `/admin/orders?stage=${key}` : "/admin/orders"} className={`chip shrink-0 ${(f.stage ?? "") === key ? "chip-active" : ""}`}>
              {label}
            </Link>
          ))}
        </div>
      )}

      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7" action="/admin/orders">
        {f.stage && <input type="hidden" name="stage" value={f.stage} />}
        {f.sleeping && <input type="hidden" name="sleeping" value="1" />}
        <input name="q" defaultValue={f.q} placeholder="Order #, name, email, IG, phone" className="input lg:col-span-2" />
        <select name="payment" defaultValue={f.payment ?? ""} className="input">
          <option value="">Any payment</option>
          <option value="unpaid">Needs payment (any)</option>
          {Object.entries(PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="fulfillment" defaultValue={f.fulfillment ?? ""} className="input">
          <option value="">Any fulfillment</option>
          {Object.entries(FULFILLMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="delivery" defaultValue={f.delivery ?? ""} className="input">
          <option value="">Any delivery</option>
          <option value="shipping">Shipping</option>
          <option value="pickup">Pick-up</option>
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold">
          <input type="checkbox" name="preorder" value="1" defaultChecked={f.preorder} /> Pre-orders only
        </label>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Filter</button>
          <Link href={f.sleeping ? "/admin/orders?sleeping=1" : "/admin/orders"} className="btn-ghost px-3">Reset</Link>
        </div>
        <div className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3">
          <span className="text-muted">From</span>
          <input type="date" name="from" defaultValue={f.from} className="input py-2" />
          <span className="text-muted">to</span>
          <input type="date" name="to" defaultValue={f.to} className="input py-2" />
        </div>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3">Order</th>
              <th className="px-3 py-3">Customer</th>
              <th className="px-3 py-3">Date</th>
              <th className="px-3 py-3">Items</th>
              <th className="px-3 py-3">Total</th>
              <th className="px-3 py-3">Payment</th>
              <th className="px-5 py-3">Fulfillment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(orders ?? []).map((o) => (
              <tr key={o.id} className="hover:bg-cream/60">
                <td className="px-5 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-mono font-bold hover:underline">{o.order_number}</Link>
                  <div className="mt-0.5 flex gap-1">
                    {o.is_preorder && <span className="text-[10px] font-bold uppercase text-rose-deep">Pre-order</span>}
                    <span className="text-[10px] font-bold uppercase text-muted">{o.delivery_method === "pickup" ? "Pick-up" : "Ship"}</span>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <p className="font-semibold">{o.first_name} {o.last_name}</p>
                  <p className="text-xs text-muted">{o.email}</p>
                </td>
                <td className="px-3 py-3 text-muted">{formatDate(o.created_at, true)}</td>
                <td className="px-3 py-3 tabular-nums">{o.order_items.reduce((n: number, i: { quantity: number }) => n + i.quantity, 0)}</td>
                <td className="px-3 py-3 font-semibold tabular-nums">{formatPeso(o.total)}</td>
                <td className="px-3 py-3"><PaymentBadge status={o.payment_status} /></td>
                <td className="px-5 py-3">
                  <div className="flex gap-1"><FulfillmentBadge status={o.fulfillment_status} />{o.sleeping_at && <SleepingBadge />}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(orders ?? []).length === 0 && <p className="p-8 text-center text-muted">No orders match.</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Link href={pageHref(page - 1)} className="btn-ghost">← Prev</Link>}
          <span className="px-3 text-muted">Page {page} of {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)} className="btn-ghost">Next →</Link>}
        </div>
      )}

      {f.sleeping && (
        <form action={runSleepJobNow} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <p className="text-muted">
            Completed, cancelled and abandoned unpaid orders with no activity for 7 days go to sleep automatically every night (3 AM).
            Any update wakes them up.
          </p>
          <button className="btn-ghost">Run sleep job now</button>
        </form>
      )}
    </div>
  );
}
