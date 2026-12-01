"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useCart } from "@/components/cart/cart-context";
import { formatPeso } from "@/lib/format";
import { publicImageUrl } from "@/lib/storage";
import { useLiveCart } from "../cart/cart-view";
import { placeOrder, quoteShipping, type ShippingQuote } from "./actions";

type Prefill = Record<
  | "first_name" | "last_name" | "nickname" | "email" | "phone" | "instagram"
  | "address_line1" | "address_line2" | "city" | "province" | "postal_code",
  string
>;

type Settings = {
  accepting_orders: boolean;
  pickup_enabled: boolean;
  pickup_details: string | null;
  shipping_enabled: boolean;
  shipping_details: string | null;
};

export function CheckoutForm({
  signedIn,
  profile,
  settings,
  provinces,
}: {
  signedIn: boolean;
  profile: Prefill | null;
  settings: Settings;
  provinces: string[];
}) {
  const router = useRouter();
  const { lines, ready, subtotal, clear } = useCart();
  const { notice } = useLiveCart();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<"pickup" | "shipping">(
    settings.shipping_enabled || !settings.pickup_enabled ? "shipping" : "pickup",
  );
  const [province, setProvince] = useState(profile?.province && provinces.includes(profile.province) ? profile.province : "");
  const [quote, setQuote] = useState<ShippingQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const cartKey = lines.map((l) => `${l.variantId}:${l.quantity}`).join(",");

  // Live J&T fee: recomputed when the province or cart changes.
  useEffect(() => {
    if (method !== "shipping" || !province || !ready || lines.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when not applicable
      setQuote(null);
      return;
    }
    let live = true;
    setQuoting(true);
    quoteShipping(province, lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity }))).then((q) => {
      if (live) {
        setQuote(q);
        setQuoting(false);
      }
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cartKey captures lines
  }, [method, province, ready, cartKey]);

  const shippingFee = method === "shipping" ? quote?.fee ?? null : 0;
  const payNow = subtotal + (shippingFee ?? 0);

  if (!ready) return <div className="mt-10 h-64 animate-pulse rounded-[var(--radius-card)] bg-paper" />;

  if (lines.length === 0) {
    return (
      <div className="card mt-10 p-10 text-center">
        <p className="font-display text-2xl">Your cart is empty</p>
        <Link href="/shop" className="btn-primary mt-6">Back to shop</Link>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "");
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const res = await placeOrder({
        contact: {
          first_name: s("first_name"),
          last_name: s("last_name"),
          nickname: s("nickname"),
          email: s("email"),
          phone: s("phone").replace(/[\s-]/g, ""),
          instagram: s("instagram"),
        },
        delivery:
          method === "shipping"
            ? {
                method,
                address_line1: s("address_line1"),
                address_line2: s("address_line2") || undefined,
                city: s("city"),
                province: s("province"),
                postal_code: s("postal_code"),
                special_instructions: s("special_instructions") || undefined,
              }
            : { method, special_instructions: s("special_instructions") || undefined },
        items: lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        save_details: f.get("save_details") === "on",
        agree: (f.get("agree") === "on") as true,
      });
      if (res.ok) {
        clear();
        router.push(`/orders/${res.orderNumber}?t=${res.token}`);
      } else {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  const p = profile;
  const field = (name: keyof Prefill, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={props.className}>
      <label htmlFor={name} className="label">
        {label}
        {props.required && <span className="text-rose-deep"> *</span>}
      </label>
      <input
        id={name}
        name={name}
        defaultValue={p?.[name] ?? ""}
        {...props}
        className={`input ${fieldErrors[name] ? "border-danger" : ""}`}
        aria-invalid={Boolean(fieldErrors[name])}
      />
      {fieldErrors[name] && <p className="mt-1 text-xs font-semibold text-danger">{fieldErrors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]" noValidate>
      <div className="space-y-6">
        {!settings.accepting_orders && (
          <p className="rounded-xl bg-butter px-4 py-3 text-sm font-semibold">Orders are paused right now. You can still look around ♡</p>
        )}
        {error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger" role="alert">{error}</p>}
        {notice && <p className="rounded-xl bg-butter px-4 py-3 text-sm font-semibold">{notice}</p>}

        {!signedIn && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-mint/60 px-5 py-4 text-sm">
            <span>Have an account? Sign in to save your details and see all your orders.</span>
            <Link href="/login?next=/checkout" className="font-bold text-sage-deep underline underline-offset-4">Sign in</Link>
          </div>
        )}

        <section className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl">Your details</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {field("first_name", "First name", { required: true, autoComplete: "given-name" })}
            {field("last_name", "Last name", { required: true, autoComplete: "family-name" })}
            {field("nickname", "Nickname", { required: true, placeholder: "What should Hya call you?" })}
            {field("instagram", "Instagram username", { required: true, placeholder: "@username" })}
            {field("email", "Email", { required: true, type: "email", autoComplete: "email" })}
            {field("phone", "Mobile number", { required: true, type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "09XX XXX XXXX" })}
          </div>
        </section>

        <section className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl">Delivery</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {settings.shipping_enabled && (
              <MethodOption
                checked={method === "shipping"}
                onChange={() => setMethod("shipping")}
                title="J&T Express shipping"
                body={settings.shipping_details ?? "Ships from Valenzuela. Fee is based on your province and parcel weight."}
              />
            )}
            {settings.pickup_enabled && (
              <MethodOption
                checked={method === "pickup"}
                onChange={() => setMethod("pickup")}
                title="Pick-up"
                body={settings.pickup_details ?? "Collect your order in person."}
              />
            )}
          </div>

          {method === "shipping" && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {field("address_line1", "Street address", { required: true, autoComplete: "address-line1", className: "sm:col-span-2" })}
              {field("address_line2", "Unit / building / barangay (optional)", { autoComplete: "address-line2", className: "sm:col-span-2" })}
              {field("city", "City / municipality", { required: true, autoComplete: "address-level2" })}
              {provinces.length > 0 ? (
                <div>
                  <label htmlFor="province" className="label">
                    Province<span className="text-rose-deep"> *</span>
                  </label>
                  <select
                    id="province"
                    name="province"
                    required
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    autoComplete="address-level1"
                    className={`input ${fieldErrors.province ? "border-danger" : ""}`}
                  >
                    <option value="">Choose province…</option>
                    {provinces.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  {fieldErrors.province && <p className="mt-1 text-xs font-semibold text-danger">{fieldErrors.province}</p>}
                </div>
              ) : (
                field("province", "Province", { required: true, autoComplete: "address-level1" })
              )}
              {field("postal_code", "Postal code", { required: true, inputMode: "numeric", autoComplete: "postal-code" })}
            </div>
          )}

          <div className="mt-5">
            <label htmlFor="special_instructions" className="label">Special instructions (optional)</label>
            <textarea id="special_instructions" name="special_instructions" rows={3} maxLength={500} className="input" placeholder="Anything Hya should know?" />
          </div>
        </section>

        <section className="card p-6 text-sm leading-relaxed sm:p-7">
          <h2 className="font-display text-xl">✿ A few reminders</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-ink/85">
            <li>Full payment via GCash is required to confirm your order. You&apos;ll get the QR code on the next page.</li>
            <li>J&amp;T shipping is calculated from your province and parcel weight and included in your payment. For very large orders it may be invoiced separately.</li>
            <li>Confirmed and paid orders are non-refundable.</li>
            <li>A tracking number will be provided once your parcel ships.</li>
          </ul>
          <label className="mt-4 flex items-start gap-3 font-semibold">
            <input type="checkbox" name="agree" className="mt-1 h-4 w-4 accent-[var(--color-rose-deep)]" required />
            I&apos;ve double-checked my order and delivery details and agree to the reminders above.
          </label>
          {fieldErrors.agree && <p className="mt-1 text-xs font-semibold text-danger">{fieldErrors.agree}</p>}
          {signedIn && (
            <label className="mt-3 flex items-start gap-3">
              <input type="checkbox" name="save_details" defaultChecked className="mt-1 h-4 w-4 accent-[var(--color-rose-deep)]" />
              Save these details to my account for next time
            </label>
          )}
        </section>
      </div>

      <aside className="card h-fit p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-xl">Your order</h2>
        <ul className="mt-4 max-h-80 space-y-3 overflow-auto pr-1">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-3 text-sm">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
                {l.image && <Image src={publicImageUrl(l.image)!} alt="" fill sizes="56px" className="object-cover" />}
                <span className="absolute -right-0 -top-0 grid h-5 min-w-5 place-items-center rounded-bl-lg bg-ink px-1 text-[11px] font-bold text-cream">
                  {l.quantity}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{l.name}</p>
                {l.variantName && <p className="text-muted">{l.variantName}</p>}
              </div>
              <p className="font-bold tabular-nums">{formatPeso(l.price * l.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-bold tabular-nums">{formatPeso(subtotal)}</dd></div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">
              J&amp;T shipping
              {method === "shipping" && quote?.grams ? <span className="block text-xs">~{quote.grams >= 1000 ? `${(quote.grams / 1000).toFixed(1)} kg` : `${quote.grams} g`} parcel</span> : null}
            </dt>
            <dd className="text-right">
              {method === "pickup" ? (
                <span className="text-muted">Free (pick-up)</span>
              ) : !province ? (
                <span className="text-muted">Choose province</span>
              ) : quoting ? (
                <span className="text-muted">Calculating…</span>
              ) : shippingFee !== null ? (
                <span className="font-bold tabular-nums">{formatPeso(shippingFee)}</span>
              ) : (
                <span className="text-muted">Invoiced before dispatch</span>
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
          <span className="font-bold">Pay now</span>
          <span className="font-display text-3xl tabular-nums">{formatPeso(payNow)}</span>
        </div>
        <button type="submit" disabled={pending || !settings.accepting_orders} className="btn-primary mt-5 h-12 w-full text-base">
          {pending ? "Placing order…" : "Place order & pay with GCash"}
        </button>
        <p className="mt-3 text-center text-xs text-muted">Prices are re-checked when you place your order.</p>
      </aside>
    </form>
  );
}

function MethodOption({ checked, onChange, title, body }: { checked: boolean; onChange: () => void; title: string; body: string }) {
  return (
    <label className={`cursor-pointer rounded-2xl border-2 p-4 transition ${checked ? "border-ink bg-white" : "border-line bg-paper hover:border-ink/40"}`}>
      <span className="flex items-center gap-2">
        <input type="radio" name="method" checked={checked} onChange={onChange} className="accent-[var(--color-ink)]" />
        <span className="font-bold">{title}</span>
      </span>
      <span className="mt-1 block text-sm leading-relaxed text-muted">{body}</span>
    </label>
  );
}
