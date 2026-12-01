import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type OrderFilters = {
  payment?: string;
  fulfillment?: string;
  q?: string;
  delivery?: string;
  preorder?: boolean;
  sleeping?: boolean;
  from?: string;
  to?: string;
  stage?: string;
};

export function parseOrderFilters(sp: Record<string, string | string[] | undefined>): OrderFilters {
  const s = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : undefined);
  return {
    payment: s("payment"),
    fulfillment: s("fulfillment"),
    q: s("q"),
    delivery: s("delivery"),
    preorder: s("preorder") === "1",
    sleeping: s("sleeping") === "1",
    from: s("from"),
    to: s("to"),
    stage: s("stage"),
  };
}

const PAYMENT = ["unpaid", "submitted", "verified", "rejected", "balance_due", "refunded"];
const FULFILLMENT = ["pending", "preparing", "ready_for_pickup", "shipped", "completed", "cancelled"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyOrderFilters<T extends { eq: any; in: any; or: any; is: any; not: any; gte: any; lte: any }>(query: T, f: OrderFilters): T {
  let q = query;
  if (f.payment === "unpaid") q = q.in("payment_status", ["unpaid", "rejected", "balance_due"]);
  else if (f.payment && PAYMENT.includes(f.payment)) q = q.eq("payment_status", f.payment);
  if (f.fulfillment && FULFILLMENT.includes(f.fulfillment)) q = q.eq("fulfillment_status", f.fulfillment);
  if (f.stage === "needs_payment") q = q.in("payment_status", ["unpaid", "submitted", "rejected", "balance_due"]).neq("fulfillment_status", "cancelled");
  if (f.stage === "to_ship") q = q.eq("payment_status", "verified").in("fulfillment_status", ["pending", "preparing"]);
  if (f.stage === "in_transit") q = q.in("fulfillment_status", ["shipped", "ready_for_pickup"]);
  if (f.delivery === "pickup" || f.delivery === "shipping") q = q.eq("delivery_method", f.delivery);
  if (f.preorder) q = q.eq("is_preorder", true);
  q = f.sleeping ? q.not("sleeping_at", "is", null) : q.is("sleeping_at", null);
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) q = q.gte("created_at", `${f.from}T00:00:00+08:00`);
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) q = q.lte("created_at", `${f.to}T23:59:59+08:00`);
  if (f.q) {
    const term = f.q.trim().slice(0, 60).replace(/[%_,()*]/g, " ");
    if (term) {
      q = q.or(
        `order_number.ilike.%${term}%,email.ilike.%${term}%,first_name.ilike.%${term}%,last_name.ilike.%${term}%,instagram.ilike.%${term}%,phone.ilike.%${term}%`,
      );
    }
  }
  return q;
}

export type _Client = SupabaseClient;
