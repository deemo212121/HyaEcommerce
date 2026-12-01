import type { OrderBundle } from "@/lib/orders";
import { balanceDue } from "@/lib/orders";
import { formatDate, formatPeso } from "@/lib/format";

export function OrderItemsTable({ order }: { order: OrderBundle }) {
  const due = balanceDue(order);
  return (
    <div>
      <ul className="divide-y divide-line">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-3 text-sm">
            <div>
              <p className="font-semibold">
                {i.product_name} <span className="text-muted">× {i.quantity}</span>
              </p>
              {i.variant_name && <p className="text-muted">{i.variant_name}</p>}
              {i.is_preorder && <p className="text-[11px] font-bold uppercase tracking-wider text-rose-deep">Pre-order</p>}
            </div>
            <p className="font-bold tabular-nums">{formatPeso(i.line_total)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
        <Row label="Subtotal" value={formatPeso(order.subtotal)} />
        <Row
          label="Shipping"
          value={
            order.delivery_method === "pickup"
              ? "Pick-up"
              : order.shipping_fee === null
                ? "To be invoiced"
                : formatPeso(order.shipping_fee)
          }
        />
        <Row label="Total" value={formatPeso(order.total)} strong />
        {order.amount_paid > 0 && <Row label="Paid" value={`− ${formatPeso(order.amount_paid)}`} />}
        {order.amount_paid > 0 && due > 0 && <Row label="Balance due" value={formatPeso(due)} strong />}
      </dl>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className={strong ? "font-bold" : "text-muted"}>{label}</dt>
      <dd className={`tabular-nums ${strong ? "font-display text-lg" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}

export function OrderTimeline({ events }: { events: OrderBundle["order_events"] }) {
  return (
    <ol className="relative space-y-5 border-l-2 border-line pl-6">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-paper bg-rose" />
          <p className="text-sm leading-relaxed">{e.message}</p>
          <p className="text-xs text-muted">{formatDate(e.created_at, true)}</p>
        </li>
      ))}
    </ol>
  );
}

export function DeliveryBlock({ order }: { order: OrderBundle }) {
  return (
    <div className="text-sm leading-relaxed">
      <p className="font-semibold">
        {order.first_name} {order.last_name} {order.nickname && <span className="text-muted">({order.nickname})</span>}
      </p>
      <p className="text-muted">{order.email} · {order.phone}{order.instagram && ` · @${order.instagram}`}</p>
      <p className="mt-2">
        {order.delivery_method === "pickup" ? (
          <span className="font-semibold">Pick-up</span>
        ) : (
          <>
            <span className="font-semibold">J&amp;T shipping to:</span>
            <br />
            {order.address_line1}
            {order.address_line2 && <>, {order.address_line2}</>}
            <br />
            {order.city}, {order.province} {order.postal_code}
          </>
        )}
      </p>
      {order.tracking_number && (
        <p className="mt-2">
          Tracking no.: <span className="font-mono font-bold">{order.tracking_number}</span>
        </p>
      )}
      {order.special_instructions && <p className="mt-2 italic text-muted">“{order.special_instructions}”</p>}
    </div>
  );
}
