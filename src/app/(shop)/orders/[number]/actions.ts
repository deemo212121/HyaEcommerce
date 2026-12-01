"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrderForViewer, canSubmitPayment } from "@/lib/orders";
import { paymentSchema } from "@/lib/validation";

export type PaymentState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = new Set(["image/webp", "image/jpeg", "image/png"]);

async function looksLikeImage(file: File) {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isJpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isWebp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45;
  return isPng || isJpg || isWebp;
}

export async function submitPayment(_prev: PaymentState, formData: FormData): Promise<PaymentState> {
  const parsed = paymentSchema.safeParse({
    order_number: formData.get("order_number"),
    token: formData.get("token") ?? "",
    reference_number: formData.get("reference_number"),
    amount: formData.get("amount"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }

  const file = formData.get("receipt");
  if (!(file instanceof File) || file.size === 0) return { fieldErrors: { receipt: "Please attach your GCash receipt screenshot." } };
  if (file.size > MAX_BYTES || !TYPES.has(file.type) || !(await looksLikeImage(file))) {
    return { fieldErrors: { receipt: "Receipt must be a JPG, PNG or WebP image under 3 MB." } };
  }

  const { order_number, token, reference_number, amount } = parsed.data;
  const viewer = await getOrderForViewer(order_number, token || null);
  if (!viewer) return { error: "We couldn't find that order." };
  const { order } = viewer;
  if (!canSubmitPayment(order)) return { error: "This order isn't waiting for a payment right now." };

  const admin = createAdminClient();

  const { count } = await admin
    .from("payment_submissions")
    .select("id", { count: "exact", head: true })
    .eq("order_id", order.id)
    .eq("status", "pending");
  if ((count ?? 0) > 0) return { error: "Your previous payment proof is still being reviewed." };

  const ext = file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
  const path = `${order.id}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await admin.storage.from("payment-receipts").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (upErr) {
    console.error("receipt upload failed", upErr);
    return { error: "Upload failed. Please try again." };
  }

  const { error: insErr } = await admin.from("payment_submissions").insert({
    order_id: order.id,
    reference_number,
    amount,
    receipt_path: path,
  });
  if (insErr) {
    await admin.storage.from("payment-receipts").remove([path]);
    return { error: "Could not save your payment. Please try again." };
  }

  await admin.from("orders").update({ payment_status: "submitted" }).eq("id", order.id);
  await admin.from("order_events").insert({
    order_id: order.id,
    kind: "payment",
    message: `Payment proof submitted (ref ${reference_number}, ₱${amount.toFixed(2)}). Waiting for verification.`,
  });

  revalidatePath(`/orders/${order_number}`);
  return { ok: true };
}
