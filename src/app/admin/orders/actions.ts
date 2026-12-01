"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";
import { FULFILLMENT_LABEL } from "@/lib/format";
import type { FulfillmentStatus } from "@/lib/types";
import { blockedReason, isAllowedMove } from "@/lib/fulfillment";

const uuid = z.string().uuid();

function refresh(orderId?: string) {
  revalidatePath("/admin", "layout");
  if (orderId) revalidatePath(`/admin/orders/${orderId}`);
}

export async function reviewPayment(formData: FormData) {
  const { user } = await assertAdmin();
  const submissionId = uuid.parse(formData.get("submission_id"));
  const approve = formData.get("decision") === "approve";
  const reason = String(formData.get("reason") ?? "").slice(0, 300);
  if (!approve && !reason.trim()) throw new Error("Please give a reason so the customer knows what to fix.");

  const admin = createAdminClient();
  const { data: sub } = await admin.from("payment_submissions").select("order_id").eq("id", submissionId).single();
  const { error } = await admin.rpc("review_payment", {
    p_submission_id: submissionId,
    p_approve: approve,
    p_reason: reason,
    p_actor: user.id,
  });
  if (error) throw new Error(error.message);
  await logActivity(user.id, approve ? "payment.approve" : "payment.reject", "payment_submission", submissionId, {
    order_id: sub?.order_id,
    reason: reason || undefined,
  });
  refresh(sub?.order_id);
}

const FULFILLMENT: FulfillmentStatus[] = ["pending", "preparing", "ready_for_pickup", "shipped", "completed"];

const CUSTOMER_MESSAGE: Partial<Record<FulfillmentStatus, string>> = {
  preparing: "Your order is being prepared with love ♡",
  ready_for_pickup: "Your order is ready for pick-up!",
  shipped: "Your order has shipped!",
  completed: "Order completed. Thank you for supporting From Hya ♡",
};

export type FulfillmentState = { error?: string; ok?: boolean };

const GUARD_TEXT: Record<string, string> = {
  NOT_PAID: "This order isn't fully paid yet. Verify the payment first.",
  TRACKING_REQUIRED: "Enter the J&T tracking number to mark it as shipped.",
  NOT_SHIPPING_ORDER: "This is a pick-up order.",
  NOT_PICKUP_ORDER: "This is a shipping order.",
  SHIP_FIRST: "Ship it (or mark ready for pick-up) before completing.",
};

export async function updateFulfillment(_: FulfillmentState, formData: FormData): Promise<FulfillmentState> {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const parsedStatus = z.enum(FULFILLMENT as [FulfillmentStatus, ...FulfillmentStatus[]]).safeParse(formData.get("status"));
  if (!parsedStatus.success) return { error: "Unknown status." };
  const status = parsedStatus.data;
  const trackingInput = formData.get("tracking_number");

  const admin = createAdminClient();
  const { data: before } = await admin
    .from("orders")
    .select("fulfillment_status, tracking_number, payment_status, delivery_method")
    .eq("id", orderId)
    .single();
  if (!before) return { error: "Order not found." };

  // tracking-only edit (same status)
  const tracking = trackingInput === null ? before.tracking_number : String(trackingInput).trim().slice(0, 60) || null;

  if (status !== before.fulfillment_status) {
    if (!isAllowedMove(before, status)) {
      return { error: blockedReason(before) ?? "That step isn't allowed from here. Move one step at a time." };
    }
    if (status === "shipped" && !tracking) return { error: GUARD_TEXT.TRACKING_REQUIRED };
  }

  const { error } = await admin.from("orders").update({ fulfillment_status: status, tracking_number: tracking }).eq("id", orderId);
  if (error) {
    const code = Object.keys(GUARD_TEXT).find((k) => error.message.includes(k));
    return { error: code ? GUARD_TEXT[code] : error.message };
  }

  if (before.fulfillment_status !== status) {
    const msg = (CUSTOMER_MESSAGE[status] ?? `Status: ${FULFILLMENT_LABEL[status]}`) + (status === "shipped" && tracking ? ` Tracking no. ${tracking}.` : "");
    await admin.from("order_events").insert({ order_id: orderId, kind: "fulfillment", message: msg, actor_id: user.id });
  } else if (tracking && tracking !== before.tracking_number) {
    await admin.from("order_events").insert({ order_id: orderId, kind: "fulfillment", message: `Tracking no. ${tracking}.`, actor_id: user.id });
  }
  await logActivity(user.id, "order.fulfillment", "order", orderId, { from: before.fulfillment_status, to: status, tracking });
  refresh(orderId);
  return { ok: true };
}

export async function setShippingFee(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const raw = String(formData.get("shipping_fee") ?? "").trim();
  const fee = raw === "" ? null : z.coerce.number().min(0).max(100000).parse(raw);

  const admin = createAdminClient();
  const { data: o } = await admin.from("orders").select("subtotal, amount_paid, payment_status").eq("id", orderId).single();
  if (!o) throw new Error("Order not found");
  const total = Number(o.subtotal) + (fee ?? 0);
  const paid = Number(o.amount_paid);

  let payment_status = o.payment_status;
  if (paid > 0) payment_status = paid >= total ? "verified" : "balance_due";

  await admin.from("orders").update({ shipping_fee: fee, payment_status }).eq("id", orderId);
  await admin.from("order_events").insert({
    order_id: orderId,
    kind: "shipping_fee",
    message:
      fee === null
        ? "Shipping fee cleared."
        : `Shipping fee set to ₱${fee.toFixed(2)}.` + (paid > 0 && paid < total ? ` Please pay the remaining ₱${(total - paid).toFixed(2)} via GCash on this page.` : ""),
    actor_id: user.id,
  });
  await logActivity(user.id, "order.shipping_fee", "order", orderId, { fee });
  refresh(orderId);
}

export async function saveAdminNotes(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const notes = String(formData.get("admin_notes") ?? "").slice(0, 2000);
  const admin = createAdminClient();
  await admin.from("orders").update({ admin_notes: notes || null }).eq("id", orderId);
  await logActivity(user.id, "order.notes", "order", orderId);
  refresh(orderId);
}

export async function addCustomerNote(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const message = String(formData.get("message") ?? "").trim().slice(0, 500);
  if (!message) return;
  const admin = createAdminClient();
  await admin.from("order_events").insert({ order_id: orderId, kind: "note", message, actor_id: user.id });
  // touch the order so it counts as activity
  await admin.from("orders").update({ updated_at: new Date().toISOString() }).eq("id", orderId);
  await logActivity(user.id, "order.note", "order", orderId, { message });
  refresh(orderId);
}

export async function cancelOrder(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const reason = String(formData.get("reason") ?? "").slice(0, 300);
  const admin = createAdminClient();
  const { error } = await admin.rpc("cancel_order", { p_order_id: orderId, p_reason: reason, p_actor: user.id });
  if (error) throw new Error(error.message === "CANNOT_CANCEL" ? "Shipped, completed or cancelled orders can't be cancelled." : error.message);
  await logActivity(user.id, "order.cancel", "order", orderId, { reason });
  refresh(orderId);
}

export async function markRefunded(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const admin = createAdminClient();
  await admin.from("orders").update({ payment_status: "refunded" }).eq("id", orderId);
  await admin.from("order_events").insert({ order_id: orderId, kind: "payment", message: "Payment refunded.", actor_id: user.id });
  await logActivity(user.id, "order.refund", "order", orderId);
  refresh(orderId);
}

export async function wakeOrder(formData: FormData) {
  const { user } = await assertAdmin();
  const orderId = uuid.parse(formData.get("order_id"));
  const admin = createAdminClient();
  // the touch trigger clears sleeping_at and refreshes last_activity_at
  await admin.from("orders").update({ sleeping_at: null }).eq("id", orderId);
  await logActivity(user.id, "order.wake", "order", orderId);
  refresh(orderId);
}

export async function runSleepJobNow() {
  const { user } = await assertAdmin();
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("put_history_to_sleep");
  if (error) throw new Error(error.message);
  await logActivity(user.id, "history.sleep_now", "system", null, data ?? {});
  refresh();
}
