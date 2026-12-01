"use client";

import { useActionState } from "react";
import type { DeliveryMethod, FulfillmentStatus, PaymentStatus } from "@/lib/types";
import { FULFILLMENT_LABEL } from "@/lib/format";
import { blockedReason, nextStep, path, previousStep } from "@/lib/fulfillment";
import { updateFulfillment, type FulfillmentState } from "../actions";

type Props = {
  orderId: string;
  delivery_method: DeliveryMethod;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  tracking_number: string | null;
};

export function FulfillmentPanel(o: Props) {
  const [state, action, pending] = useActionState<FulfillmentState, FormData>(updateFulfillment, {});
  const steps = path(o);
  const current = steps.indexOf(o.fulfillment_status);
  const blocked = blockedReason(o);
  const next = nextStep(o);
  const prev = previousStep(o);

  return (
    <section className="card p-6">
      <h2 className="font-display text-xl">Fulfillment</h2>

      {/* Stepper */}
      <ol className="mt-4 flex items-center gap-1">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col items-center gap-1 text-center">
            <span
              className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${
                i < current ? "bg-sage-deep text-white" : i === current ? "bg-ink text-cream" : "border-2 border-line text-muted"
              }`}
            >
              {i < current ? "✓" : i + 1}
            </span>
            <span className={`text-[10px] font-semibold leading-tight ${i === current ? "text-ink" : "text-muted"}`}>
              {s === "pending" ? "Paid?" : FULFILLMENT_LABEL[s]}
            </span>
          </li>
        ))}
      </ol>

      {state.error && <p className="mt-4 rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger" role="alert">{state.error}</p>}

      {blocked && o.fulfillment_status !== "cancelled" && (
        <p className="mt-4 rounded-xl bg-butter px-3 py-2.5 text-sm font-semibold">🔒 {blocked}</p>
      )}

      {next && (
        <form action={action} className="mt-4 space-y-2">
          <input type="hidden" name="order_id" value={o.orderId} />
          <input type="hidden" name="status" value={next.status} />
          {next.needsTracking && (
            <div>
              <label className="label" htmlFor="tracking_number">J&amp;T tracking number</label>
              <input id="tracking_number" name="tracking_number" required defaultValue={o.tracking_number ?? ""} className="input font-mono" placeholder="e.g. 7801234567890" />
            </div>
          )}
          <button disabled={pending} className="btn-primary w-full">{pending ? "Saving…" : `${next.label} →`}</button>
        </form>
      )}

      {o.fulfillment_status === "shipped" && (
        <form action={action} className="mt-4 flex gap-2">
          <input type="hidden" name="order_id" value={o.orderId} />
          <input type="hidden" name="status" value="shipped" />
          <input name="tracking_number" defaultValue={o.tracking_number ?? ""} className="input py-2 font-mono text-sm" aria-label="Tracking number" />
          <button disabled={pending} className="btn-ghost shrink-0">Update no.</button>
        </form>
      )}

      {prev && !blocked && o.fulfillment_status !== "cancelled" && (
        <form action={action} className="mt-3 text-center">
          <input type="hidden" name="order_id" value={o.orderId} />
          <input type="hidden" name="status" value={prev} />
          <button disabled={pending} className="text-xs font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">
            ← Undo: back to {prev === "pending" ? "pending" : FULFILLMENT_LABEL[prev].toLowerCase()}
          </button>
        </form>
      )}
    </section>
  );
}
