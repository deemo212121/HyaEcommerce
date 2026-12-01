import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth";
import type { Order, OrderEvent, OrderItem, PaymentSubmission } from "@/lib/types";

export type OrderBundle = Order & {
  order_items: OrderItem[];
  payment_submissions: (PaymentSubmission & { receipt_url?: string | null })[];
  order_events: OrderEvent[];
};

const ORDER_SELECT = "*, order_items(*), payment_submissions(*), order_events(*)";

function normalise(o: OrderBundle): OrderBundle {
  o.subtotal = Number(o.subtotal);
  o.total = Number(o.total);
  o.amount_paid = Number(o.amount_paid);
  o.shipping_fee = o.shipping_fee === null ? null : Number(o.shipping_fee);
  o.order_items = (o.order_items ?? []).map((i) => ({ ...i, unit_price: Number(i.unit_price), line_total: Number(i.line_total) }));
  o.payment_submissions = (o.payment_submissions ?? [])
    .map((s) => ({ ...s, amount: Number(s.amount) }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  o.order_events = (o.order_events ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return o;
}

/**
 * Load an order for whoever is looking: the signed-in owner, an admin, or a
 * guest holding the order's access token. Returns null when not allowed.
 */
export async function getOrderForViewer(orderNumber: string, token?: string | null) {
  if (!/^HYA-\d{6}-[A-Z0-9]{4}$/.test(orderNumber)) return null;
  const admin = createAdminClient();
  const { data } = await admin.from("orders").select(ORDER_SELECT).eq("order_number", orderNumber).maybeSingle<OrderBundle>();
  if (!data) return null;

  const { user, profile } = await getSession();
  const isAdmin = profile?.role === "admin";
  const isOwner = Boolean(user && data.customer_id === user.id);
  const hasToken = Boolean(token && token === data.access_token);
  if (!isAdmin && !isOwner && !hasToken) return null;

  const order = normalise(data);
  if (!isAdmin) order.order_events = order.order_events.filter((e) => e.visible_to_customer);
  return { order, isAdmin, isOwner };
}

export async function getOrderById(id: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle<OrderBundle>();
  return data ? normalise(data) : null;
}

export async function signReceiptUrls(subs: PaymentSubmission[], expiresIn = 60 * 30) {
  if (subs.length === 0) return {} as Record<string, string>;
  const admin = createAdminClient();
  const { data } = await admin.storage.from("payment-receipts").createSignedUrls(subs.map((s) => s.receipt_path), expiresIn);
  const out: Record<string, string> = {};
  data?.forEach((d, i) => {
    if (d.signedUrl) out[subs[i].id] = d.signedUrl;
  });
  return out;
}

export function balanceDue(o: Pick<Order, "total" | "amount_paid">) {
  return Math.max(0, Number(o.total) - Number(o.amount_paid));
}

export function canSubmitPayment(o: Order) {
  return (
    o.fulfillment_status !== "cancelled" &&
    ["unpaid", "rejected", "balance_due"].includes(o.payment_status) &&
    balanceDue(o) > 0
  );
}
