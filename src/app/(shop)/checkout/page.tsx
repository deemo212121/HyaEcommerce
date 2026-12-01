import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const supabase = await createClient();
  const [{ user, profile }, settings, { data: provinces }] = await Promise.all([
    getSession(),
    getSettings(),
    supabase.from("ph_provinces").select("name").order("sort_order").order("name"),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
      <p className="eyebrow">✿ Almost yours</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">Checkout</h1>
      <CheckoutForm
        signedIn={Boolean(user)}
        provinces={(provinces ?? []).map((p) => p.name)}
        profile={
          profile
            ? {
                first_name: profile.first_name ?? "",
                last_name: profile.last_name ?? "",
                nickname: profile.nickname ?? "",
                email: profile.email ?? user?.email ?? "",
                phone: profile.phone ?? "",
                instagram: profile.instagram ?? "",
                address_line1: profile.address_line1 ?? "",
                address_line2: profile.address_line2 ?? "",
                city: profile.city ?? "",
                province: profile.province ?? "",
                postal_code: profile.postal_code ?? "",
              }
            : null
        }
        settings={{
          accepting_orders: settings.accepting_orders,
          pickup_enabled: settings.pickup_enabled,
          pickup_details: settings.pickup_details,
          shipping_enabled: settings.shipping_enabled,
          shipping_details: settings.shipping_details,
        }}
      />
    </div>
  );
}
