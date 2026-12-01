import Link from "next/link";
import { OrderDemo } from "./order-demo";

export const metadata = { title: "Order demo" };

export default function DemoPage() {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/admin/guide" className="text-sm text-muted hover:text-ink">← Setup guide</Link>
        <h1 className="mt-1 font-display text-3xl">Demo: from payment to J&amp;T delivery</h1>
        <p className="mt-1 text-sm text-muted">
          A practice run with a pretend order. Nothing here touches real orders, so click freely.
        </p>
      </div>
      <OrderDemo />
      <div className="card p-5 text-sm">
        <p className="font-display text-lg">Pick-up orders</p>
        <p className="mt-1 text-muted">
          Same flow, but instead of J&amp;T: after preparing, press <b>Ready for pick-up</b> (the customer gets the update), then{" "}
          <b>Mark as picked up / completed</b> when they collect it.
        </p>
      </div>
    </div>
  );
}
