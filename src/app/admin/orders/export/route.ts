import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { applyOrderFilters, parseOrderFilters } from "@/lib/admin-orders";
import { logActivity } from "@/lib/activity";

function csvCell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  // Prevent spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request: NextRequest) {
  const { user, profile } = await getSession();
  if (!user || profile?.role !== "admin") return new NextResponse("Forbidden", { status: 403 });

  const sp = Object.fromEntries(request.nextUrl.searchParams);
  const filters = parseOrderFilters(sp);
  const supabase = await createClient();

  type ExportItem = { product_name: string; variant_name: string | null; quantity: number; unit_price: number; line_total: number };
  type ExportRow = Record<string, unknown> & { order_items: ExportItem[] };

  const rows: ExportRow[] = [];
  const chunk = 1000;
  for (let from = 0; ; from += chunk) {
    let q = supabase.from("orders").select("*, order_items(product_name, variant_name, quantity, unit_price, line_total)");
    q = applyOrderFilters(q, filters);
    const { data, error } = await q.order("created_at", { ascending: false }).range(from, from + chunk - 1);
    if (error) return new NextResponse(error.message, { status: 500 });
    rows.push(...((data ?? []) as ExportRow[]));
    if (!data || data.length < chunk) break;
  }

  const header = [
    "order_number", "created_at", "first_name", "last_name", "nickname", "email", "phone", "instagram",
    "delivery_method", "address_line1", "address_line2", "city", "province", "postal_code",
    "items", "subtotal", "shipping_fee", "total", "amount_paid", "payment_status", "fulfillment_status",
    "tracking_number", "is_preorder", "special_instructions",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    const items = r.order_items
      .map((i) => `${i.quantity}x ${i.product_name}${i.variant_name ? ` (${i.variant_name})` : ""} @${i.unit_price}`)
      .join("; ");
    lines.push(header.map((h) => csvCell(h === "items" ? items : r[h])).join(","));
  }

  await logActivity(user.id, "orders.export", "order", null, { count: rows.length, filters });

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="from-hya-orders-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
