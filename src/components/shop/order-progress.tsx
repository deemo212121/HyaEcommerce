import type { Order } from "@/lib/types";

type Step = { label: string; hint?: string };

export function OrderProgress({ order }: { order: Order }) {
  if (order.fulfillment_status === "cancelled") {
    return (
      <div className="card bg-danger/5 p-5 text-sm">
        <p className="font-display text-lg text-danger">Order cancelled</p>
        {order.cancel_reason && <p className="mt-1">{order.cancel_reason}</p>}
      </div>
    );
  }

  const shipping = order.delivery_method === "shipping";
  const steps: Step[] = [
    { label: "Order placed" },
    { label: "Paid", hint: order.payment_status === "submitted" ? "Checking your payment" : undefined },
    { label: "Preparing" },
    shipping ? { label: "Shipped", hint: "J&T Express" } : { label: "Ready for pick-up" },
    { label: shipping ? "Delivered" : "Picked up" },
  ];

  const paid = order.payment_status === "verified" || ["preparing", "shipped", "ready_for_pickup", "completed"].includes(order.fulfillment_status);
  const rank: Record<string, number> = { pending: paid ? 2 : 1, preparing: 3, shipped: 4, ready_for_pickup: 4, completed: 5 };
  const done = rank[order.fulfillment_status] ?? 1; // number of completed steps

  return (
    <div className="card p-5 sm:p-6">
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const state = i < done ? "done" : i === done ? "current" : "todo";
          return (
            <li key={s.label} className="relative flex flex-1 flex-col items-center text-center">
              {i > 0 && (
                <span className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${i < done ? "bg-sage-deep" : "bg-line"}`} aria-hidden="true" />
              )}
              <span
                className={`relative z-10 grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${
                  state === "done" ? "bg-sage-deep text-white" : state === "current" ? "bg-rose-deep text-white ring-4 ring-blush" : "border-2 border-line bg-paper text-muted"
                }`}
              >
                {state === "done" ? "✓" : i + 1}
              </span>
              <span className={`mt-2 text-[11px] font-bold leading-tight sm:text-xs ${state === "todo" ? "text-muted" : "text-ink"}`}>{s.label}</span>
              {state === "current" && s.hint && <span className="mt-0.5 text-[10px] text-muted">{s.hint}</span>}
            </li>
          );
        })}
      </ol>

      {shipping && order.tracking_number && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mint px-4 py-3 text-sm">
          <span>
            J&amp;T tracking no. <span className="font-mono font-bold">{order.tracking_number}</span>
          </span>
          <a href="https://www.jtexpress.ph/" target="_blank" rel="noreferrer" className="font-bold text-sage-deep underline underline-offset-4">
            Track on J&amp;T →
          </a>
        </div>
      )}
    </div>
  );
}
