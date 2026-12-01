"use client";

import { useActionState, useRef, useState } from "react";
import { compressImage, RECEIPT_IMAGE_OPTS } from "@/lib/images";
import { submitPayment, type PaymentState } from "./actions";

export function PaymentForm({ orderNumber, token, amountDue }: { orderNumber: string; token?: string; amountDue: number }) {
  const [state, action, pending] = useActionState<PaymentState, FormData>(submitPayment, {});
  const [preview, setPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileRef = useRef<File | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setFileError(null);
    if (!f) return;
    setCompressing(true);
    try {
      const small = await compressImage(f, RECEIPT_IMAGE_OPTS);
      fileRef.current = small;
      setPreview(URL.createObjectURL(small));
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not read that image.");
      fileRef.current = null;
      setPreview(null);
    } finally {
      setCompressing(false);
    }
  }

  function wrappedAction(fd: FormData) {
    if (fileRef.current) fd.set("receipt", fileRef.current);
    return action(fd);
  }

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-mint p-5 text-sm">
        <p className="font-display text-xl text-sage-deep">Thank you! ♡</p>
        <p className="mt-1">Your payment proof was sent. Hya will verify it and update your order — you can check back here anytime.</p>
      </div>
    );
  }

  const fe = state.fieldErrors ?? {};

  return (
    <form action={wrappedAction} className="space-y-4">
      <input type="hidden" name="order_number" value={orderNumber} />
      {token && <input type="hidden" name="token" value={token} />}
      {state.error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger" role="alert">{state.error}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reference_number" className="label">GCash reference no. <span className="text-rose-deep">*</span></label>
          <input id="reference_number" name="reference_number" inputMode="numeric" required className="input font-mono tracking-wider" placeholder="e.g. 1012 345 678901" />
          {fe.reference_number && <p className="mt-1 text-xs font-semibold text-danger">{fe.reference_number}</p>}
        </div>
        <div>
          <label htmlFor="amount" className="label">Amount sent (₱) <span className="text-rose-deep">*</span></label>
          <input id="amount" name="amount" type="number" step="0.01" min="1" required defaultValue={amountDue.toFixed(2)} className="input tabular-nums" />
          {fe.amount && <p className="mt-1 text-xs font-semibold text-danger">{fe.amount}</p>}
        </div>
      </div>

      <div>
        <span className="label">Receipt screenshot <span className="text-rose-deep">*</span></span>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-white p-5 text-center text-sm transition hover:border-rose-deep">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={preview} alt="Receipt preview" className="max-h-64 rounded-lg object-contain" />
          ) : (
            <>
              <span className="font-bold">{compressing ? "Compressing…" : "Tap to choose a screenshot"}</span>
              <span className="text-muted">JPG or PNG · we shrink it for you, text stays readable</span>
            </>
          )}
          <input name="receipt" type="file" accept="image/*" className="sr-only" onChange={onFile} />
        </label>
        {(fileError || fe.receipt) && <p className="mt-1 text-xs font-semibold text-danger">{fileError || fe.receipt}</p>}
      </div>

      <button type="submit" disabled={pending || compressing} className="btn-rose h-12 w-full text-base">
        {pending ? "Sending…" : "Submit payment proof"}
      </button>
    </form>
  );
}
