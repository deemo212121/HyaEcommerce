import type { DeliveryMethod, FulfillmentStatus, PaymentStatus } from "@/lib/types";

type OrderLike = {
  delivery_method: DeliveryMethod;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
};

export type Step = { status: FulfillmentStatus; label: string; needsTracking?: boolean };

/** The ordered fulfillment path for this order. */
export function path(o: Pick<OrderLike, "delivery_method">): FulfillmentStatus[] {
  return o.delivery_method === "shipping"
    ? ["pending", "preparing", "shipped", "completed"]
    : ["pending", "preparing", "ready_for_pickup", "completed"];
}

/** Why fulfillment is locked, or null if the admin may move it forward. */
export function blockedReason(o: OrderLike): string | null {
  if (o.fulfillment_status === "cancelled") return "This order is cancelled.";
  if (o.fulfillment_status === "completed") return null;
  if (o.payment_status === "balance_due") return "Waiting for the remaining balance. Fulfillment unlocks once it's verified.";
  if (o.payment_status !== "verified") return "Waiting for payment. Fulfillment unlocks once the GCash payment is verified.";
  return null;
}

/** The next forward step, if any. */
export function nextStep(o: OrderLike): Step | null {
  if (blockedReason(o)) return null;
  const p = path(o);
  const i = p.indexOf(o.fulfillment_status);
  const next = i >= 0 ? p[i + 1] : undefined;
  if (!next) return null;
  const labels: Record<string, string> = {
    preparing: "Start preparing",
    shipped: "Mark as shipped",
    ready_for_pickup: "Ready for pick-up",
    completed: o.delivery_method === "shipping" ? "Mark as delivered / completed" : "Mark as picked up / completed",
  };
  return { status: next, label: labels[next], needsTracking: next === "shipped" };
}

/** One step back (to fix a mistake). */
export function previousStep(o: OrderLike): FulfillmentStatus | null {
  const p = path(o);
  const i = p.indexOf(o.fulfillment_status);
  return i > 0 ? p[i - 1] : null;
}

export function isAllowedMove(o: OrderLike, to: FulfillmentStatus) {
  if (to === "pending") return previousStep(o) === "pending";
  return nextStep(o)?.status === to || previousStep(o) === to;
}
