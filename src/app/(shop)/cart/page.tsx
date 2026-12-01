import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-10 sm:px-6">
      <p className="eyebrow">✿ Your basket</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">Cart</h1>
      <CartView />
    </div>
  );
}
