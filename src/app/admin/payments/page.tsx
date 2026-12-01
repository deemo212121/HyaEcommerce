import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth";
import { signReceiptUrls } from "@/lib/orders";
import type { PaymentSubmission } from "@/lib/types";
import { ReviewCard } from "./review-card";

export const metadata = { title: "Payments" };

type Row = PaymentSubmission & {
  orders: { id: string; order_number: string; first_name: string; last_name: string; total: number; amount_paid: number };
};

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = sp.tab === "approved" || sp.tab === "rejected" ? sp.tab : "pending";

  const admin = createAdminClient();
  const { data } = await admin
    .from("payment_submissions")
    .select("*, orders(id, order_number, first_name, last_name, total, amount_paid)")
    .eq("status", tab)
    .order("created_at", { ascending: tab === "pending" })
    .limit(50)
    .returns<Row[]>();
  const subs = data ?? [];
  const urls = await signReceiptUrls(subs);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">GCash</p>
        <h1 className="font-display text-3xl">Payment verification</h1>
        <p className="text-sm text-muted">Compare the reference number and amount with your GCash history before approving.</p>
      </div>
      <div className="flex gap-2">
        {(["pending", "approved", "rejected"] as const).map((t) => (
          <Link key={t} href={`/admin/payments?tab=${t}`} className={`chip capitalize ${tab === t ? "chip-active" : ""}`}>{t}</Link>
        ))}
      </div>
      <div className="grid gap-4 2xl:grid-cols-2">
        {subs.map((s) => (
          <ReviewCard
            key={s.id}
            sub={s}
            receiptUrl={urls[s.id]}
            order={{
              id: s.orders.id,
              order_number: s.orders.order_number,
              name: `${s.orders.first_name} ${s.orders.last_name}`,
              total: Number(s.orders.total),
              amount_paid: Number(s.orders.amount_paid),
            }}
          />
        ))}
      </div>
      {subs.length === 0 && <p className="card p-10 text-center text-muted">{tab === "pending" ? "All caught up ✿" : "Nothing here yet."}</p>}
    </div>
  );
}
