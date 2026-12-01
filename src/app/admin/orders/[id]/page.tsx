import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrderById, signReceiptUrls, balanceDue } from "@/lib/orders";
import { formatDate, formatPeso } from "@/lib/format";
import { FulfillmentBadge, PaymentBadge, SleepingBadge } from "@/components/ui/status-badge";
import { DeliveryBlock, OrderItemsTable } from "@/components/shop/order-summary";
import { SubmitButton } from "@/components/ui/submit-button";
import { ReviewCard } from "../../payments/review-card";
import { FulfillmentPanel } from "./fulfillment-panel";
import { CopyForJnt } from "./copy-jnt";
import {
  addCustomerNote,
  cancelOrder,
  markRefunded,
  saveAdminNotes,
  setShippingFee,

  wakeOrder,
} from "../actions";

export const metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await getOrderById(id);
  if (!order) notFound();
  const urls = await signReceiptUrls(order.payment_submissions);
  const cancelled = order.fulfillment_status === "cancelled";
  const due = balanceDue(order);
  const customerLink = `/orders/${order.order_number}?t=${order.access_token}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-sm text-muted hover:text-ink">← Orders</Link>
          <h1 className="mt-1 font-mono text-2xl font-bold sm:text-3xl">{order.order_number}</h1>
          <p className="text-sm text-muted">
            Placed {formatDate(order.created_at, true)} · last activity {formatDate(order.last_activity_at, true)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.is_preorder && <span className="rounded-full bg-blush px-2.5 py-0.5 text-xs font-bold text-rose-deep">Pre-order</span>}
          {order.sleeping_at && <SleepingBadge />}
          <PaymentBadge status={order.payment_status} />
          <FulfillmentBadge status={order.fulfillment_status} />
          <a href={customerLink} target="_blank" className="btn-ghost py-1.5 text-xs">Customer view ↗</a>
        </div>
      </div>

      {order.sleeping_at && (
        <form action={wakeOrder} className="card flex flex-wrap items-center justify-between gap-3 bg-ink/[0.03] p-4 text-sm">
          <input type="hidden" name="order_id" value={order.id} />
          <p>☾ This order has been sleeping since {formatDate(order.sleeping_at)} (no activity for 7+ days). Any change below wakes it.</p>
          <SubmitButton className="btn-ghost">Wake up</SubmitButton>
        </form>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-display text-xl">Items</h2>
            <div className="mt-2"><OrderItemsTable order={order} /></div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl">Payment proofs</h2>
            {order.payment_submissions.length === 0 && (
              <p className="card p-5 text-sm text-muted">No payment submitted yet. Balance: {formatPeso(due)}.</p>
            )}
            {order.payment_submissions.map((s) => (
              <ReviewCard
                key={s.id}
                sub={s}
                receiptUrl={urls[s.id]}
                order={{ id: order.id, order_number: order.order_number, name: `${order.first_name} ${order.last_name}`, total: order.total, amount_paid: order.amount_paid }}
              />
            ))}
          </section>

          <section className="card p-6">
            <h2 className="font-display text-xl">Timeline</h2>
            <ol className="mt-4 space-y-3 text-sm">
              {order.order_events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-32 shrink-0 text-xs text-muted">{formatDate(e.created_at, true)}</span>
                  <span>
                    {e.message}
                    {!e.visible_to_customer && <span className="ml-1 text-xs text-muted">(internal)</span>}
                  </span>
                </li>
              ))}
            </ol>
            <form action={addCustomerNote} className="mt-5 flex gap-2">
              <input type="hidden" name="order_id" value={order.id} />
              <input name="message" placeholder="Post an update the customer will see…" className="input py-2 text-sm" maxLength={500} />
              <SubmitButton className="btn-primary shrink-0" pendingText="…">Post</SubmitButton>
            </form>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-display text-xl">Customer &amp; delivery</h2>
            <div className="mt-3"><DeliveryBlock order={order} /></div>
            {order.customer_id ? (
              <p className="mt-3 text-xs text-muted">Registered customer account</p>
            ) : (
              <p className="mt-3 text-xs text-muted">Guest checkout</p>
            )}
            {order.delivery_method === "shipping" && (
              <>
                {order.parcel_grams ? (
                  <p className="mt-2 text-xs text-muted">
                    Estimated parcel: <b className="text-ink">~{order.parcel_grams} g</b>
                    {order.shipping_fee !== null && <> · J&amp;T fee paid {formatPeso(order.shipping_fee)}</>}
                  </p>
                ) : null}
                <CopyForJnt
                  text={[
                    `${order.first_name} ${order.last_name}`,
                    order.phone,
                    [order.address_line1, order.address_line2].filter(Boolean).join(", "),
                    `${order.city}, ${order.province} ${order.postal_code}`,
                    `Order ${order.order_number}`,
                  ].join("\n")}
                />
              </>
            )}
          </section>

          {!cancelled && (
            <FulfillmentPanel
              orderId={order.id}
              delivery_method={order.delivery_method}
              payment_status={order.payment_status}
              fulfillment_status={order.fulfillment_status}
              tracking_number={order.tracking_number}
            />
          )}

          {order.delivery_method === "shipping" && !cancelled && (
            <section className="card p-6">
              <h2 className="font-display text-xl">Shipping fee</h2>
              <p className="mt-1 text-xs text-muted">Setting a fee adds it to the total. If the customer already paid the items, they&apos;ll be asked for the balance.</p>
              <form action={setShippingFee} className="mt-3 flex gap-2">
                <input type="hidden" name="order_id" value={order.id} />
                <input name="shipping_fee" type="number" min="0" step="0.01" defaultValue={order.shipping_fee ?? ""} placeholder="₱ 0.00" className="input" />
                <SubmitButton className="btn-primary shrink-0">Save</SubmitButton>
              </form>
            </section>
          )}

          <section className="card p-6">
            <h2 className="font-display text-xl">Private notes</h2>
            <form action={saveAdminNotes} className="mt-3 space-y-2">
              <input type="hidden" name="order_id" value={order.id} />
              <textarea name="admin_notes" rows={3} defaultValue={order.admin_notes ?? ""} className="input text-sm" placeholder="Only admins see this" />
              <SubmitButton className="btn-ghost">Save notes</SubmitButton>
            </form>
          </section>

          {!cancelled && !["shipped", "completed"].includes(order.fulfillment_status) && (
            <section className="card border-danger/30 p-6">
              <h2 className="font-display text-xl text-danger">Cancel order</h2>
              <p className="mt-1 text-xs text-muted">Stock is returned automatically. The customer sees the reason.</p>
              <form action={cancelOrder} className="mt-3 space-y-2">
                <input type="hidden" name="order_id" value={order.id} />
                <input name="reason" placeholder="Reason" className="input text-sm" />
                <SubmitButton className="btn-danger w-full" pendingText="Cancelling…">Cancel order</SubmitButton>
              </form>
            </section>
          )}

          {cancelled && order.amount_paid > 0 && order.payment_status !== "refunded" && (
            <form action={markRefunded} className="card p-6">
              <input type="hidden" name="order_id" value={order.id} />
              <p className="text-sm">This cancelled order has {formatPeso(order.amount_paid)} paid.</p>
              <SubmitButton className="btn-ghost mt-3">Mark as refunded</SubmitButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
