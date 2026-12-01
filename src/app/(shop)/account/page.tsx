import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatPeso } from "@/lib/format";
import { FulfillmentBadge, PaymentBadge, SleepingBadge } from "@/components/ui/status-badge";
import type { Order } from "@/lib/types";
import { signOut } from "../(auth)/actions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "My account" };

type Row = Pick<Order, "id" | "order_number" | "created_at" | "total" | "payment_status" | "fulfillment_status" | "sleeping_at"> & {
  order_items: { quantity: number }[];
};

function groupOrders(orders: Row[]) {
  const needsPayment = (o: Row) =>
    o.fulfillment_status !== "cancelled" && ["unpaid", "rejected", "balance_due"].includes(o.payment_status);
  const done = (o: Row) => ["completed", "cancelled"].includes(o.fulfillment_status);
  return [
    {
      title: "Needs payment",
      hint: "Open the order to see the GCash QR and upload your receipt.",
      tone: "text-rose-deep",
      orders: orders.filter(needsPayment),
    },
    {
      title: "In progress",
      hint: "Payment under review, being prepared, or on its way.",
      tone: "text-sage-deep",
      orders: orders.filter((o) => !needsPayment(o) && !done(o)),
    },
    { title: "Done", hint: null, tone: "text-muted", orders: orders.filter((o) => !needsPayment(o) && done(o)) },
  ];
}

function OrderList({ orders }: { orders: Row[] }) {
  return (
    <ul className="mt-2 divide-y divide-line">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.order_number}`} className="flex flex-wrap items-center justify-between gap-3 py-3.5 hover:opacity-80">
            <div>
              <p className="font-mono text-sm font-bold">{o.order_number}</p>
              <p className="text-xs text-muted">
                {formatDate(o.created_at)} · {o.order_items.reduce((n, i) => n + i.quantity, 0)} items · {formatPeso(o.total)}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {o.sleeping_at && <SleepingBadge />}
              <PaymentBadge status={o.payment_status} />
              <FulfillmentBadge status={o.fulfillment_status} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const { user, profile } = await requireUser("/account");
  const sp = await searchParams;
  const showSleeping = sp.history === "sleeping";

  const supabase = await createClient();
  // Active orders come from the hot index; sleeping (7+ days idle, finished) history only loads on request.
  let query = supabase
    .from("orders")
    .select("id, order_number, created_at, total, payment_status, fulfillment_status, sleeping_at, order_items(quantity)")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  query = showSleeping ? query.not("sleeping_at", "is", null) : query.is("sleeping_at", null);
  const { data: orders } = await query.returns<Row[]>();

  const { count: sleepingCount } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", user.id)
    .not("sleeping_at", "is", null);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">✿ My account</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl">Hi, {profile?.nickname || profile?.first_name || "friend"}!</h1>
          <p className="mt-1 text-muted">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/account/password" className="btn-ghost">Change password</Link>
          <form action={signOut}>
            <button className="btn-ghost">Sign out</button>
          </form>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <section className="card p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl">{showSleeping ? "Sleeping history" : "My orders"}</h2>
            <div className="flex gap-2 text-sm">
              <Link href="/account" className={`chip ${!showSleeping ? "chip-active" : ""}`}>Active</Link>
              <Link href="/account?history=sleeping" className={`chip ${showSleeping ? "chip-active" : ""}`}>
                ☾ Sleeping {sleepingCount ? `(${sleepingCount})` : ""}
              </Link>
            </div>
          </div>
          {showSleeping && (
            <p className="mt-3 text-xs text-muted">
              Finished orders with no activity for 7 days are tucked away here to keep things tidy. They&apos;re all still saved.
            </p>
          )}
          {orders && orders.length > 0 ? (
            showSleeping ? (
              <OrderList orders={orders} />
            ) : (
              <div className="mt-2 space-y-6">
                {groupOrders(orders).map((g) =>
                  g.orders.length ? (
                    <div key={g.title}>
                      <h3 className={`mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] ${g.tone}`}>
                        {g.title} <span className="rounded-full bg-cream px-2 py-0.5 tabular-nums">{g.orders.length}</span>
                      </h3>
                      {g.hint && <p className="mt-1 text-xs text-muted">{g.hint}</p>}
                      <OrderList orders={g.orders} />
                    </div>
                  ) : null,
                )}
              </div>
            )
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
              {showSleeping ? "No sleeping orders." : (
                <>No active orders. <Link href="/shop" className="font-bold text-rose-deep underline">Go shopping</Link></>
              )}
            </div>
          )}
        </section>

        <section className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl">My details</h2>
          <p className="mt-1 text-sm text-muted">Used to pre-fill checkout.</p>
          <div className="mt-5">{profile && <ProfileForm profile={profile} />}</div>
        </section>
      </div>
    </div>
  );
}
