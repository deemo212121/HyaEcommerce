"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-context";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      className="relative inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-cream transition hover:bg-rose-deep"
      aria-label={`Cart, ${count} items`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M6 7h12l-1 13H7L6 7Z" strokeLinejoin="round" />
        <path d="M9 7a3 3 0 0 1 6 0" strokeLinecap="round" />
      </svg>
      <span>{ready ? count : 0}</span>
    </Link>
  );
}
