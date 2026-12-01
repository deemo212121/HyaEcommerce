import { FULFILLMENT_LABEL, PAYMENT_LABEL } from "@/lib/format";

const PAYMENT_TONE: Record<string, string> = {
  unpaid: "bg-butter text-ink",
  submitted: "bg-blush text-rose-deep",
  verified: "bg-mint text-sage-deep",
  rejected: "bg-danger/10 text-danger",
  balance_due: "bg-butter text-ink",
  refunded: "bg-line text-muted",
};

const FULFILLMENT_TONE: Record<string, string> = {
  pending: "bg-line/70 text-muted",
  preparing: "bg-butter text-ink",
  ready_for_pickup: "bg-blush text-rose-deep",
  shipped: "bg-mint text-sage-deep",
  completed: "bg-sage-deep text-white",
  cancelled: "bg-danger/10 text-danger",
};

const base = "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold";

export function PaymentBadge({ status }: { status: string }) {
  return <span className={`${base} ${PAYMENT_TONE[status] ?? ""}`}>{PAYMENT_LABEL[status] ?? status}</span>;
}

export function FulfillmentBadge({ status }: { status: string }) {
  return <span className={`${base} ${FULFILLMENT_TONE[status] ?? ""}`}>{FULFILLMENT_LABEL[status] ?? status}</span>;
}

export function SleepingBadge() {
  return <span className={`${base} bg-ink/5 text-muted`}>☾ Sleeping</span>;
}
