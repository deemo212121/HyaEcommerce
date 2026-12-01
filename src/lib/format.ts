const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

export function formatPeso(value: number | string | null | undefined) {
  return peso.format(Number(value ?? 0));
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

export const PAYMENT_LABEL: Record<string, string> = {
  unpaid: "Awaiting payment",
  submitted: "Payment under review",
  verified: "Paid",
  rejected: "Payment rejected",
  balance_due: "Balance due",
  refunded: "Refunded",
};

export const FULFILLMENT_LABEL: Record<string, string> = {
  pending: "Pending",
  preparing: "Preparing",
  ready_for_pickup: "Ready for pick-up",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
