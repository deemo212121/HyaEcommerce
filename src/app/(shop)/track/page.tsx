import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { AuthCard } from "../(auth)/auth-card";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata: Metadata = { title: "Track your order" };

async function findOrder(formData: FormData) {
  "use server";
  const number = String(formData.get("order_number") ?? "").trim().toUpperCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^HYA-\d{6}-[A-Z0-9]{4}$/.test(number) || !email) redirect("/track?error=1");
  const admin = createAdminClient();
  const { data } = await admin
    .from("orders")
    .select("order_number, access_token, email")
    .eq("order_number", number)
    .maybeSingle();
  if (!data || data.email.toLowerCase() !== email) redirect("/track?error=1");
  redirect(`/orders/${data.order_number}?t=${data.access_token}`);
}

export default async function TrackPage({ searchParams }: PageProps<"/track">) {
  const sp = await searchParams;
  return (
    <AuthCard title="Track your order" subtitle="Enter your order number and the email you used at checkout.">
      <form action={findOrder} className="space-y-4">
        {sp.error && (
          <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
            We couldn&apos;t find an order with those details.
          </p>
        )}
        <div>
          <label htmlFor="order_number" className="label">Order number</label>
          <input id="order_number" name="order_number" required placeholder="HYA-261130-AB12" className="input font-mono uppercase" />
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" required className="input" />
        </div>
        <SubmitButton pendingText="Looking…" className="btn-primary h-12 w-full text-base">Find my order</SubmitButton>
      </form>
    </AuthCard>
  );
}
