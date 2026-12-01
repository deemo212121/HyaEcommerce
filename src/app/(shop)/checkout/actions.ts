"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cartItemsSchema, checkoutSchema, type CheckoutInput } from "@/lib/validation";

export type FreshVariant = {
  id: string;
  price: number;
  stock: number | null;
  max_per_order: number;
  available: boolean;
};

/** Re-read live prices/stock for the cart so the UI never shows stale totals. */
export async function refreshCart(variantIds: string[]): Promise<FreshVariant[]> {
  const ids = variantIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 50);
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("product_variants")
    .select("id, price, stock, max_per_order, is_active, products!inner(is_active)")
    .in("id", ids);
  return (data ?? []).map((v) => ({
    id: v.id,
    price: Number(v.price),
    stock: v.stock,
    max_per_order: v.max_per_order,
    available: v.is_active && (v.stock === null || v.stock > 0),
  }));
}

const ERROR_TEXT: Record<string, string> = {
  STORE_CLOSED: "Orders are paused right now. Please check back soon.",
  EMPTY_CART: "Your cart is empty.",
  PICKUP_DISABLED: "Pick-up isn't available right now. Please choose shipping.",
  SHIPPING_DISABLED: "Shipping isn't available right now.",
  ITEM_UNAVAILABLE: "is no longer available. Please remove it from your cart.",
  OUT_OF_STOCK: "doesn't have enough stock left. Please lower the quantity.",
  BAD_QUANTITY: "has a quantity over the per-order limit.",
  BAD_PROVINCE: "Please choose your province from the list.",
};

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; token: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[issue.path.length - 1];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  const { contact, delivery, items, save_details } = parsed.data;

  // Merge duplicate lines
  const merged = new Map<string, number>();
  for (const it of items) merged.set(it.variant_id, (merged.get(it.variant_id) ?? 0) + it.quantity);
  const lines = [...merged].map(([variant_id, quantity]) => ({ variant_id, quantity }));

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id ?? null;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("place_order", {
    p_customer_id: userId,
    p_contact: contact,
    p_delivery: delivery,
    p_items: lines,
  });

  if (error) {
    const [code, name] = error.message.split(":");
    const text = ERROR_TEXT[code];
    if (text) return { ok: false, error: name ? `“${name}” ${text}` : text };
    console.error("place_order failed", error);
    return { ok: false, error: "Something went wrong placing your order. Please try again." };
  }

  const row = Array.isArray(data) ? data[0] : data;

  if (userId && save_details) {
    await supabase
      .from("profiles")
      .update({
        first_name: contact.first_name,
        last_name: contact.last_name,
        nickname: contact.nickname,
        phone: contact.phone,
        instagram: contact.instagram,
        ...(delivery.method === "shipping"
          ? {
              address_line1: delivery.address_line1,
              address_line2: delivery.address_line2 ?? null,
              city: delivery.city,
              province: delivery.province,
              postal_code: delivery.postal_code,
            }
          : {}),
      })
      .eq("id", userId);
  }

  return { ok: true, orderNumber: row.order_number, token: row.access_token };
}

export type ShippingQuote = { fee: number | null; zone: string | null; grams: number };

/** Live J&T fee for the checkout summary. The same function runs again inside place_order. */
export async function quoteShipping(province: string, items: { variant_id: string; quantity: number }[]): Promise<ShippingQuote | null> {
  const parsed = cartItemsSchema.safeParse(items);
  if (!parsed.success || !province || province.length > 80) return null;
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("quote_shipping", { p_province: province, p_items: parsed.data });
  if (error) return null;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return { fee: row.fee === null ? null : Number(row.fee), zone: row.zone, grams: row.grams };
}
