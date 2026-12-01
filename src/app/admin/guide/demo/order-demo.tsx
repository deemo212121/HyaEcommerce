"use client";

import { useState } from "react";

type Step = {
  title: string;
  who: "customer" | "you" | "jnt";
  summary: string;
  todo: string[];
  screen: (s: DemoState, set: (p: Partial<DemoState>) => void) => React.ReactNode;
  canNext?: (s: DemoState) => boolean;
};

type DemoState = { decision: "none" | "approved" | "rejected"; weighed: boolean; tracking: string; shipped: boolean; completed: boolean };

const ORDER = {
  number: "HYA-261201-AB12",
  name: "Bea Santos (Bea)",
  phone: "0917 123 4567",
  address: "12 Mabini St., Brgy. San Roque, Cebu City, Cebu 6000",
  items: [
    ["DS05 - Matcha Days · Vinyl Matte", 2, 85],
    ["In Bloom - Washi Tape", 1, 200],
  ] as [string, number, number][],
  shipping: 100,
  grams: 170,
};
const SUBTOTAL = ORDER.items.reduce((n, [, q, p]) => n + q * p, 0);
const TOTAL = SUBTOTAL + ORDER.shipping;
const peso = (n: number) => `₱${n.toFixed(2)}`;

function Mock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="flex items-center gap-1.5 border-b border-line bg-cream px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-rose/60" />
        <span className="h-2.5 w-2.5 rounded-full bg-butter" />
        <span className="h-2.5 w-2.5 rounded-full bg-sage/70" />
        <span className="ml-2 text-[11px] font-semibold text-muted">{title}</span>
      </div>
      <div className="p-4 text-sm">{children}</div>
    </div>
  );
}

const STEPS: Step[] = [
  {
    title: "Customer places an order",
    who: "customer",
    summary: "They pick items, choose J&T shipping and their province. The shipping fee is added automatically, so they pay one total.",
    todo: ["Nothing to do yet. The order appears under Orders → Needs payment."],
    screen: () => (
      <Mock title="Customer · Checkout">
        <p className="font-mono text-xs text-muted">{ORDER.number}</p>
        <ul className="mt-2 space-y-1">
          {ORDER.items.map(([n, q, p]) => (
            <li key={n} className="flex justify-between"><span>{q}× {n}</span><span>{peso(q * p)}</span></li>
          ))}
          <li className="flex justify-between text-muted"><span>J&amp;T shipping · Cebu (Visayas) · ~{ORDER.grams} g</span><span>{peso(ORDER.shipping)}</span></li>
        </ul>
        <p className="mt-2 flex justify-between border-t border-line pt-2 font-bold"><span>Pay now</span><span>{peso(TOTAL)}</span></p>
      </Mock>
    ),
  },
  {
    title: "Customer pays with GCash",
    who: "customer",
    summary: "On their order page they scan your QR, send the exact amount, then enter the reference number and upload the receipt screenshot.",
    todo: ["Nothing yet. A red dot appears on Payments in the header and in Admin → Payments."],
    screen: () => (
      <Mock title="Customer · Order page">
        <p className="font-bold">Pay with GCash · {peso(TOTAL)}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-line p-2"><p className="text-[10px] text-muted">Reference no.</p><p className="font-mono">1012 345 678901</p></div>
          <div className="rounded-lg border border-line p-2"><p className="text-[10px] text-muted">Amount</p><p>{peso(TOTAL)}</p></div>
        </div>
        <div className="mt-2 grid h-16 place-items-center rounded-lg border-2 border-dashed border-line text-xs text-muted">📷 receipt.jpg (compressed, still readable)</div>
        <p className="mt-2 rounded-lg bg-blush px-2 py-1 text-center text-xs font-bold text-rose-deep">Payment under review</p>
      </Mock>
    ),
  },
  {
    title: "You verify the payment",
    who: "you",
    summary: "Open Admin → Payments. Check it against your own GCash app before approving.",
    todo: [
      "Open your GCash app → Transactions (history).",
      `Find an incoming ${peso(TOTAL)} with the same reference number.`,
      "Match → Approve. The order becomes Paid, then Preparing automatically.",
      "No match or wrong amount → Reject with a short reason. The customer can upload a new proof.",
    ],
    canNext: (s) => s.decision === "approved",
    screen: (s, set) => (
      <Mock title="Admin · Payments">
        <div className="flex gap-3">
          <div className="grid h-24 w-16 shrink-0 place-items-center rounded-lg bg-cream text-[10px] text-muted">receipt</div>
          <div className="flex-1">
            <p className="font-mono text-xs font-bold">{ORDER.number}</p>
            <p className="text-xs">Ref <span className="font-mono">1012345678901</span> · {peso(TOTAL)}</p>
            <p className="text-xs text-muted">Order total {peso(TOTAL)} / paid ₱0.00</p>
            {s.decision === "none" ? (
              <div className="mt-2 flex gap-2">
                <button onClick={() => set({ decision: "approved" })} className="rounded-full bg-sage-deep px-3 py-1 text-xs font-bold text-white">Approve</button>
                <button onClick={() => set({ decision: "rejected" })} className="rounded-full border border-danger/40 px-3 py-1 text-xs font-bold text-danger">Reject</button>
              </div>
            ) : s.decision === "approved" ? (
              <p className="mt-2 rounded bg-mint px-2 py-1 text-xs font-bold text-sage-deep">✓ Approved → order is now Paid · Preparing</p>
            ) : (
              <div className="mt-2 space-y-1">
                <p className="rounded bg-danger/10 px-2 py-1 text-xs text-danger">Rejected: “Amount received was ₱320, ₱100 short.” The customer sees this and resubmits.</p>
                <button onClick={() => set({ decision: "approved" })} className="text-xs font-bold text-sage-deep underline">Simulate: customer resubmits → Approve</button>
              </div>
            )}
          </div>
        </div>
        {s.decision === "none" && <p className="mt-3 text-xs font-semibold text-rose-deep">👉 Try it: click Approve (or Reject to see what happens).</p>}
      </Mock>
    ),
  },
  {
    title: "Pack and weigh",
    who: "you",
    summary: "Go to Orders → Paid · to ship. Open the order, pack the items, and weigh the parcel.",
    todo: [
      `The order shows the estimated parcel weight (~${ORDER.grams} g) used for the fee.`,
      "If the real parcel lands in a heavier J&T band, edit the Shipping fee on the order. The customer sees a Balance due and shipping stays locked until they pay it.",
      "Unpaid orders are locked 🔒. You can't prepare or ship them.",
    ],
    canNext: (s) => s.weighed,
    screen: (s, set) => (
      <Mock title="Admin · Order">
        <p className="font-bold">Fulfillment</p>
        <p className="mt-1 text-xs">✓ Paid → <b>Preparing</b> → Shipped → Completed</p>
        <ul className="mt-2 list-disc pl-4 text-xs">
          {ORDER.items.map(([n, q]) => <li key={n}>{q}× {n}</li>)}
        </ul>
        <label className="mt-3 flex items-center gap-2 text-xs font-semibold">
          <input type="checkbox" checked={s.weighed} onChange={(e) => set({ weighed: e.target.checked })} />
          Packed &amp; weighed: 165 g (within the ≤500 g band, fee stays {peso(ORDER.shipping)})
        </label>
      </Mock>
    ),
  },
  {
    title: "Book it with J&T",
    who: "jnt",
    summary: "Create the J&T shipment and drop it off (or request a rider pick-up). You pay J&T the shipping fee the customer already paid you.",
    todo: [
      "Open the J&T Express PH app or website and create a new shipment (or fill in a waybill at the branch).",
      "Sender: your Valenzuela address and number. Receiver: tap Copy for J&T on the order page and paste.",
      "Enter item type (stationery), weight, and declared value. Choose drop-off at the nearest branch or rider pick-up.",
      "Hand over the parcel and pay the shipping fee.",
      "Keep the receipt. The waybill number on it is the tracking number.",
    ],
    screen: () => (
      <Mock title="J&T · Waybill (example)">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-line p-2"><p className="text-[10px] text-muted">Sender</p><p>From Hya · Valenzuela, Metro Manila</p></div>
          <div className="rounded-lg border border-line p-2"><p className="text-[10px] text-muted">Receiver</p><p>{ORDER.name}<br />{ORDER.phone}<br />{ORDER.address}</p></div>
        </div>
        <p className="mt-2 text-xs">Weight 0.17 kg · Stationery · Drop-off</p>
        <p className="mt-2 rounded-lg bg-cream px-2 py-1.5 font-mono text-sm">Waybill no.: 7801 2345 6789</p>
        <p className="mt-2 text-[11px] text-muted">J&amp;T&apos;s app screens change from time to time. The idea stays the same: sender, receiver, weight, drop-off, waybill number.</p>
      </Mock>
    ),
  },
  {
    title: "Mark as shipped",
    who: "you",
    summary: "Back in the order, press Mark as shipped and paste the waybill number. It's required.",
    todo: ["The customer's tracker moves to Shipped and shows the tracking number with a link to J&T."],
    canNext: (s) => s.shipped,
    screen: (s, set) => (
      <Mock title="Admin · Order → Fulfillment">
        {!s.shipped ? (
          <>
            <label className="text-xs font-semibold">J&amp;T tracking number</label>
            <input value={s.tracking} onChange={(e) => set({ tracking: e.target.value })} placeholder="paste waybill no." className="input mt-1 py-1.5 font-mono text-sm" />
            <button
              onClick={() => s.tracking.trim() && set({ shipped: true })}
              className="mt-2 w-full rounded-full bg-ink py-2 text-xs font-bold text-cream disabled:opacity-40"
              disabled={!s.tracking.trim()}
            >
              Mark as shipped →
            </button>
            <p className="mt-2 text-xs font-semibold text-rose-deep">👉 Try it: type any number, then press the button.</p>
          </>
        ) : (
          <p className="rounded bg-mint px-2 py-1.5 text-xs font-bold text-sage-deep">✓ Shipped · tracking {s.tracking}</p>
        )}
      </Mock>
    ),
  },
  {
    title: "Delivered → complete",
    who: "you",
    summary: "When J&T shows it delivered (or the buyer confirms), press Mark as delivered / completed.",
    todo: [
      "Done ♡ The order moves out of the active lists.",
      "After 7 quiet days it goes to Sleeping history automatically. Any change wakes it up.",
    ],
    canNext: (s) => s.completed,
    screen: (s, set) => (
      <Mock title="Customer · Order tracker">
        <ol className="flex justify-between text-[10px] font-bold">
          {["Placed", "Paid", "Preparing", "Shipped", "Delivered"].map((l, i) => (
            <li key={l} className="flex flex-col items-center gap-1">
              <span className={`grid h-6 w-6 place-items-center rounded-full ${i < (s.completed ? 5 : 4) ? "bg-sage-deep text-white" : "bg-rose-deep text-white"}`}>
                {i < (s.completed ? 5 : 4) ? "✓" : i + 1}
              </span>
              {l}
            </li>
          ))}
        </ol>
        {!s.completed && (
          <button onClick={() => set({ completed: true })} className="mt-3 w-full rounded-full bg-ink py-2 text-xs font-bold text-cream">
            (Admin) Mark as delivered / completed
          </button>
        )}
        {s.completed && <p className="mt-3 text-center font-display text-lg text-sage-deep">All done! ✿</p>}
      </Mock>
    ),
  },
];

const WHO = {
  customer: ["Customer", "bg-blush text-rose-deep"],
  you: ["You (admin)", "bg-ink text-cream"],
  jnt: ["J&T", "bg-butter text-ink"],
} as const;

export function OrderDemo() {
  const [i, setI] = useState(0);
  const [state, setState] = useState<DemoState>({ decision: "none", weighed: false, tracking: "", shipped: false, completed: false });
  const set = (p: Partial<DemoState>) => setState((s) => ({ ...s, ...p }));
  const step = STEPS[i];
  const locked = step.canNext ? !step.canNext(state) : false;

  return (
    <div className="space-y-5">
      <ol className="flex gap-1">
        {STEPS.map((s, n) => (
          <li key={s.title} className="flex-1">
            <button
              onClick={() => setI(n)}
              className={`h-2 w-full rounded-full transition ${n < i ? "bg-sage-deep" : n === i ? "bg-rose-deep" : "bg-line"}`}
              aria-label={`Step ${n + 1}: ${s.title}`}
            />
          </li>
        ))}
      </ol>

      <div className="card grid gap-6 p-6 md:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Step {i + 1} of {STEPS.length}</p>
          <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${WHO[step.who][1]}`}>{WHO[step.who][0]}</span>
          <h2 className="mt-2 font-display text-2xl">{step.title}</h2>
          <p className="mt-2 leading-relaxed text-ink/85">{step.summary}</p>
          <ul className="mt-4 space-y-2 text-sm">
            {step.todo.map((t) => (
              <li key={t} className="flex gap-2"><span className="text-rose-deep">✿</span><span>{t}</span></li>
            ))}
          </ul>
        </div>
        <div>{step.screen(state, set)}</div>
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0} className="btn-ghost">← Back</button>
        {i < STEPS.length - 1 ? (
          <button onClick={() => setI((n) => n + 1)} disabled={locked} className="btn-primary" title={locked ? "Do the action in the demo screen first" : undefined}>
            {locked ? "Try the step first" : "Next →"}
          </button>
        ) : (
          <button
            onClick={() => {
              setI(0);
              setState({ decision: "none", weighed: false, tracking: "", shipped: false, completed: false });
            }}
            className="btn-ghost"
          >
            Restart demo
          </button>
        )}
      </div>
    </div>
  );
}
