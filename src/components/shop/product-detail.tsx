"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Product } from "@/lib/types";
import { formatPeso } from "@/lib/format";
import { publicImageUrl } from "@/lib/storage";
import { useCart } from "@/components/cart/cart-context";
import { Flower } from "@/components/ui/flower";
import { QuantityStepper } from "./quantity-stepper";

export function ProductDetail({ product }: { product: Product }) {
  const { add } = useCart();
  const variants = product.product_variants;
  const optionNames = product.option_names;

  // Values available per option, in variant order
  const optionValues = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const name of optionNames) {
      map[name] = [...new Set(variants.map((v) => v.options[name]).filter(Boolean))];
    }
    return map;
  }, [optionNames, variants]);

  const firstAvailable = variants.find((v) => v.stock === null || v.stock > 0) ?? variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(firstAvailable?.options ?? {});
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);

  const variant =
    optionNames.length === 0
      ? variants[0]
      : variants.find((v) => optionNames.every((n) => v.options[n] === selected[n]));

  const stockLeft = variant?.stock ?? null;
  const soldOut = !variant || (stockLeft !== null && stockLeft <= 0);
  const max = variant ? Math.max(1, Math.min(variant.max_per_order, stockLeft ?? Infinity)) : 1;

  function isValueAvailable(name: string, value: string) {
    const trial = { ...selected, [name]: value };
    return variants.some(
      (v) =>
        optionNames.every((n) => !trial[n] || v.options[n] === trial[n]) && (v.stock === null || v.stock > 0),
    );
  }

  function choose(name: string, value: string) {
    const next = { ...selected, [name]: value };
    // If the combination doesn't exist, snap other options to the first valid one.
    if (!variants.some((v) => optionNames.every((n) => v.options[n] === next[n]))) {
      const match = variants.find((v) => v.options[name] === value);
      if (match) Object.assign(next, match.options);
    }
    setSelected(next);
    setQty(1);
  }

  function addToCart() {
    if (!variant || soldOut) return;
    add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variantName: optionNames.length ? variant.name : null,
        price: variant.price,
        image: product.product_images[0]?.path ?? null,
        max,
        isPreorder: product.is_preorder,
      },
      qty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  const images = product.product_images;
  const mainImg = publicImageUrl(images[activeImg]?.path);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
      {/* Gallery */}
      <div>
        <div className="relative aspect-square overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
          {mainImg ? (
            <Image src={mainImg} alt={images[activeImg]?.alt ?? product.name} fill priority sizes="(min-width:1024px) 55vw, 100vw" className="object-contain" />
          ) : (
            <div className="grid h-full place-items-center text-rose/40">
              <Flower className="h-16 w-16" />
            </div>
          )}
        </div>
        {images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImg(i)}
                className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition ${
                  i === activeImg ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"
                }`}
                aria-label={`Show image ${i + 1}`}
              >
                <Image src={publicImageUrl(img.path)!} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="lg:pt-4">
        {product.categories && (
          <Link href={`/shop?category=${product.categories.slug}`} className="eyebrow hover:underline">
            {product.categories.name}
          </Link>
        )}
        <h1 className="mt-2 font-display text-4xl leading-tight text-ink sm:text-5xl">{product.name}</h1>
        <p className="mt-4 text-2xl font-bold text-ink">{variant ? formatPeso(variant.price) : "—"}</p>

        {product.is_preorder && (
          <div className="mt-5 rounded-2xl border border-rose/30 bg-blush/60 p-4 text-sm leading-relaxed text-ink">
            <p className="font-bold text-rose-deep">✿ Pre-order item</p>
            <p className="mt-1">
              {product.preorder_note ?? "This item is made especially for you after you order."}
              {product.preorder_ships_on && (
                <> Expected to ship around <strong>{new Date(product.preorder_ships_on).toLocaleDateString("en-PH", { month: "long", day: "numeric" })}</strong>.</>
              )}
            </p>
          </div>
        )}

        {/* Options */}
        <div className="mt-7 space-y-5">
          {optionNames.map((name) => (
            <fieldset key={name}>
              <legend className="label">
                {name}: <span className="font-normal text-muted">{selected[name]}</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {optionValues[name].map((value) => {
                  const active = selected[name] === value;
                  const available = isValueAvailable(name, value);
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => choose(name, value)}
                      aria-pressed={active}
                      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                        active
                          ? "border-ink bg-ink text-cream"
                          : "border-line bg-paper text-ink hover:border-ink"
                      } ${available ? "" : "line-through opacity-50"}`}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        {/* Quantity + add */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <QuantityStepper value={qty} max={max} onChange={setQty} disabled={soldOut} />
          <button type="button" onClick={addToCart} disabled={soldOut} className="btn-primary h-12 flex-1 px-8 text-base sm:flex-none">
            {soldOut ? "Sold out" : added ? "Added ✓" : `Add to cart · ${formatPeso((variant?.price ?? 0) * qty)}`}
          </button>
        </div>
        <div className="mt-3 min-h-5 text-sm text-muted">
          {added ? (
            <Link href="/cart" className="font-semibold text-rose-deep underline underline-offset-4">
              View cart &amp; checkout →
            </Link>
          ) : stockLeft !== null && stockLeft > 0 && stockLeft <= 5 ? (
            <span className="font-semibold text-rose-deep">Only {stockLeft} left</span>
          ) : (
            <span>Max {variant?.max_per_order ?? 10} per order</span>
          )}
        </div>

        {product.description && (
          <div className="mt-8 border-t border-line pt-6">
            <h2 className="eyebrow">Details</h2>
            <div className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{product.description}</div>
          </div>
        )}
      </div>
    </div>
  );
}
