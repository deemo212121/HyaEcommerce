import type { Product } from "@/lib/types";

export function priceRange(p: Product) {
  const prices = p.product_variants.map((v) => v.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function isSoldOut(p: Product) {
  return p.product_variants.every((v) => v.stock !== null && v.stock <= 0);
}
