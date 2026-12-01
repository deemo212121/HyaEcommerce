import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { balanceDue, canSubmitPayment, getOrderForViewer } from "@/lib/orders";
import { getSettings } from "@/lib/catalog";
import { publicImageUrl } from "@/lib/storage";
import { formatDate, formatPeso } from "@/lib/format";
import { FulfillmentBadge, PaymentBadge } from "@/components/ui/status-badge";
import { DeliveryBlock, OrderItemsTable, OrderTimeline } from "@/components/shop/order-summary";
import { OrderProgress } from "@/components/shop/order-progress";
import { PaymentForm } from "./payment-form";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({ params, searchParams }: PageProps<"/orders/[number]">) {
  const { number } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : undefined;

  const [viewer, settings] = await Promise.all([getOrderForViewer(number, token), getSettings()]);
  if (!viewer) notFound();
  const { order } = viewer;

  const due = balanceDue(order);
  const needsPayment = canSubmitPayment(order);
  const latest = order.payment_submissions[0];
  const qr = publicImageUrl(settings.gcash_qr_path, "store-assets");

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">✿ Thank you, {order.nickname || order.first_name}!</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl">Order {order.order_number}</h1>
          <p className="mt-2 text-muted">Placed {formatDate(order.created_at, true)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PaymentBadge status={order.payment_status} />
          <FulfillmentBadge status={order.fulfillment_status} />
        </div>
      </div>

      {!viewer.isOwner && token && (
        <p className="mt-6 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
          Bookmark this page — it&apos;s your private link to this order. You can also find it anytime via{" "}
          <Link href="/track" className="font-bold underline underline-offset-4">Track order</Link> with your email.
        </p>
      )}

      <div className="mt-8">
        <OrderProgress order={order} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {needsPayment && (
            <section className="card overflow-hidden">
              <div className="bg-ink px-6 py-4 text-cream">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blush">Step 2 of 2</p>
                <h2 className="font-display text-2xl">
                  {order.payment_status === "rejected" ? "Please resubmit your payment" : "Pay with GCash"}
                </h2>
              </div>
              <div className="grid gap-6 p-6 sm:grid-cols-[220px_1fr]">
                <div className="text-center">
                  {qr ? (
                    <div className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-2xl border border-line bg-white">
                      <Image src={qr} alt="From Hya GCash QR code" fill sizes="220px" className="object-contain p-2" />
                    </div>
                  ) : (
                    <div className="grid aspect-square place-items-center rounded-2xl border border-dashed border-line p-4 text-sm text-muted">
                      QR code coming soon — message @{settings.instagram_handle} for payment details.
                    </div>
                  )}
                  {(settings.gcash_name || settings.gcash_number) && (
                    <p className="mt-3 text-sm">
                      <span className="font-bold">{settings.gcash_name}</span>
                      <br />
                      <span className="font-mono">{settings.gcash_number}</span>
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-sm text-muted">Amount to send</p>
                  <p className="font-display text-4xl tabular-nums">{formatPeso(due)}</p>
                  <p className="mt-1 text-sm text-muted">
                    Add your order number <span className="font-mono font-bold text-ink">{order.order_number}</span> in the GCash message if you can.
                  </p>
                  {order.payment_status === "rejected" && latest?.reject_reason && (
                    <p className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
                      <strong>Why it was rejected:</strong> {latest.reject_reason}
                    </p>
                  )}
                  <div className="mt-5">
                    <PaymentForm orderNumber={order.order_number} token={token} amountDue={due} />
                  </div>
                </div>
              </div>
            </section>
          )}

          {order.payment_status === "submitted" && (
            <section className="card bg-blush/50 p-6">
              <h2 className="font-display text-xl">Payment under review ♡</h2>
              <p className="mt-1 text-sm">Hya will check your GCash payment and update this page. No need to resend.</p>
            </section>
          )}

          <section className="card p-6">
            <h2 className="font-display text-xl">Items</h2>
            <div className="mt-2">
              <OrderItemsTable order={order} />
            </div>
          </section>

          {order.payment_submissions.length > 0 && (
            <section className="card p-6">
              <h2 className="font-display text-xl">Payment history</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {order.payment_submissions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span>
                      Ref <span className="font-mono font-semibold">{s.reference_number}</span> · {formatPeso(s.amount)}
                      <span className="block text-xs text-muted">{formatDate(s.created_at, true)}</span>
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        s.status === "approved" ? "bg-mint text-sage-deep" : s.status === "rejected" ? "bg-danger/10 text-danger" : "bg-blush text-rose-deep"
                      }`}
                    >
                      {s.status === "approved" ? "Verified" : s.status === "rejected" ? "Rejected" : "Reviewing"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="card p-6">
            <h2 className="font-display text-xl">Delivery</h2>
            <div className="mt-3">
              <DeliveryBlock order={order} />
            </div>
          </section>
          <section className="card p-6">
            <h2 className="font-display text-xl">Status updates</h2>
            <div className="mt-4">
              <OrderTimeline events={order.order_events} />
            </div>
          </section>
          <p className="px-2 text-xs leading-relaxed text-muted">
            Questions? Message <a className="font-semibold underline" href={`https://instagram.com/${settings.instagram_handle}`} target="_blank" rel="noreferrer">@{settings.instagram_handle}</a> on Instagram with your order number.
          </p>
        </aside>
      </div>
    </div>
  );
}
