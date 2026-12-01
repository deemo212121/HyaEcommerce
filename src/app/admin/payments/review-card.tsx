import Link from "next/link";
import { formatDate, formatPeso } from "@/lib/format";
import type { PaymentSubmission } from "@/lib/types";
import { SubmitButton } from "@/components/ui/submit-button";
import { reviewPayment } from "../orders/actions";

export function ReviewCard({
  sub,
  receiptUrl,
  order,
}: {
  sub: PaymentSubmission;
  receiptUrl?: string;
  order?: { id: string; order_number: string; name: string; total: number; amount_paid: number };
}) {
  const statusTone =
    sub.status === "approved" ? "bg-mint text-sage-deep" : sub.status === "rejected" ? "bg-danger/10 text-danger" : "bg-blush text-rose-deep";
  return (
    <div className="card grid gap-4 p-4 sm:grid-cols-[160px_1fr]">
      <a href={receiptUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line bg-white">
        {receiptUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
          <img src={receiptUrl} alt={`Receipt ${sub.reference_number}`} className="h-52 w-full object-contain sm:h-60" />
        ) : (
          <div className="grid h-52 place-items-center text-xs text-muted">No preview</div>
        )}
      </a>
      <div className="flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {order && (
              <Link href={`/admin/orders/${order.id}`} className="font-mono text-sm font-bold hover:underline">
                {order.order_number}
              </Link>
            )}
            {order && <p className="text-sm">{order.name}</p>}
            <p className="mt-1 text-xs text-muted">Submitted {formatDate(sub.created_at, true)}</p>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusTone}`}>{sub.status}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-xs text-muted">Reference no.</dt>
            <dd className="font-mono font-bold">{sub.reference_number}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Amount claimed</dt>
            <dd className="font-bold tabular-nums">{formatPeso(sub.amount)}</dd>
          </div>
          {order && (
            <div className="col-span-2">
              <dt className="text-xs text-muted">Order total / already paid</dt>
              <dd className="tabular-nums">
                {formatPeso(order.total)} / {formatPeso(order.amount_paid)}
                {Number(sub.amount) < order.total - order.amount_paid && (
                  <span className="ml-2 rounded bg-butter px-1.5 text-xs font-bold">less than balance</span>
                )}
              </dd>
            </div>
          )}
        </dl>
        {sub.reject_reason && <p className="mt-2 text-sm text-danger">Reason: {sub.reject_reason}</p>}

        {sub.status === "pending" && (
          <div className="mt-auto flex flex-col gap-2 pt-4 sm:flex-row sm:items-end">
            <form action={reviewPayment}>
              <input type="hidden" name="submission_id" value={sub.id} />
              <input type="hidden" name="decision" value="approve" />
              <SubmitButton className="btn-primary w-full bg-sage-deep sm:w-auto" pendingText="Approving…">
                Approve
              </SubmitButton>
            </form>
            <form action={reviewPayment} className="flex flex-1 gap-2">
              <input type="hidden" name="submission_id" value={sub.id} />
              <input type="hidden" name="decision" value="reject" />
              <input name="reason" required placeholder="Reason (shown to customer)" className="input py-2 text-sm" />
              <SubmitButton className="btn-danger shrink-0" pendingText="…">Reject</SubmitButton>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
