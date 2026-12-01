"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/cart-context";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { Flower } from "@/components/ui/flower";
import { formatPeso } from "@/lib/format";
import { publicImageUrl } from "@/lib/storage";
import { refreshCart } from "../checkout/actions";

/** Sync cart lines with live prices / stock. Returns names of removed lines. */
export function useLiveCart() {
  const { lines, ready, replace } = useCart();
  const [notice, setNotice] = useState<string | null>(null);
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    if (!ready || synced) return;
    if (lines.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to sync
      setSynced(true);
      return;
    }
    refreshCart(lines.map((l) => l.variantId)).then((fresh) => {
      const byId = new Map(fresh.map((f) => [f.id, f]));
      const removed: string[] = [];
      const changed: string[] = [];
      const next = lines.flatMap((l) => {
        const f = byId.get(l.variantId);
        if (!f || !f.available) {
          removed.push(l.name);
          return [];
        }
        const max = Math.max(1, Math.min(f.max_per_order, f.stock ?? Infinity));
        if (f.price !== l.price) changed.push(l.name);
        return [{ ...l, price: f.price, max, quantity: Math.min(l.quantity, max) }];
      });
      replace(next);
      const msgs = [];
      if (removed.length) msgs.push(`Removed (no longer available): ${removed.join(", ")}.`);
      if (changed.length) msgs.push(`Price updated: ${changed.join(", ")}.`);
      setNotice(msgs.join(" ") || null);
      setSynced(true);
    });
  }, [ready, synced, lines, replace]);

  return { notice, synced };
}

export function CartView() {
  const { lines, ready, subtotal, count, setQuantity, remove } = useCart();
  const { notice } = useLiveCart();

  if (!ready) return <div className="mt-10 h-40 animate-pulse rounded-[var(--radius-card)] bg-paper" />;

  if (lines.length === 0) {
    return (
      <div className="card mt-10 flex flex-col items-center p-12 text-center">
        <Flower className="h-10 w-10 text-rose" />
        <p className="mt-4 font-display text-2xl">Your cart is empty</p>
        <p className="mt-1 text-muted">Little joys are waiting in the shop.</p>
        <Link href="/shop" className="btn-primary mt-6">Start shopping</Link>
      </div>
    );
  }

  const hasPreorder = lines.some((l) => l.isPreorder);

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        {notice && <p className="mb-4 rounded-xl bg-butter px-4 py-3 text-sm font-semibold">{notice}</p>}
        <ul className="card divide-y divide-line">
          {lines.map((l) => {
            const img = publicImageUrl(l.image);
            return (
              <li key={l.variantId} className="flex gap-4 p-4 sm:p-5">
                <Link href={`/product/${l.slug}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-white">
                  {img && <Image src={img} alt={l.name} fill sizes="96px" className="object-cover" />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/product/${l.slug}`} className="font-display text-lg leading-snug hover:text-rose-deep">
                        {l.name}
                      </Link>
                      {l.variantName && <p className="text-sm text-muted">{l.variantName}</p>}
                      {l.isPreorder && <p className="text-xs font-bold uppercase tracking-wider text-rose-deep">Pre-order</p>}
                    </div>
                    <p className="font-bold tabular-nums">{formatPeso(l.price * l.quantity)}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <QuantityStepper size="sm" value={l.quantity} max={l.max} onChange={(n) => setQuantity(l.variantId, n)} />
                    <button type="button" onClick={() => remove(l.variantId)} className="text-sm font-semibold text-muted underline-offset-4 hover:text-danger hover:underline">
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="card h-fit p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-xl">Summary</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Items ({count})</dt>
            <dd className="font-bold tabular-nums">{formatPeso(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Shipping</dt>
            <dd className="text-right text-muted">Invoiced before dispatch</dd>
          </div>
        </dl>
        <div className="mt-4 flex justify-between border-t border-line pt-4">
          <span className="font-bold">Subtotal</span>
          <span className="font-display text-2xl tabular-nums">{formatPeso(subtotal)}</span>
        </div>
        {hasPreorder && (
          <p className="mt-4 rounded-xl bg-blush/70 p-3 text-xs leading-relaxed">
            Your cart has pre-order items — they are prepared especially for you after payment.
          </p>
        )}
        <Link href="/checkout" className="btn-primary mt-5 h-12 w-full text-base">
          Checkout
        </Link>
        <Link href="/shop" className="mt-3 block text-center text-sm font-semibold text-muted hover:text-ink">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
