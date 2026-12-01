import Link from "next/link";
import type { Metadata } from "next";
import { getSettings } from "@/lib/catalog";
import { Flower } from "@/components/ui/flower";

export const metadata: Metadata = { title: "How to order" };

const STEPS = [
  {
    title: "Create an account (optional, but nice)",
    body: "Sign up to save your name and address, see all your orders in one place, and chat with Hya. You can also check out as a guest.",
    link: { href: "/signup", label: "Create an account" },
  },
  {
    title: "Pick your little joys",
    body: "Browse the shop by category or search. On a product page, choose the design, material or finish, set the quantity, then tap Add to cart. Some items have a per-order limit.",
    link: { href: "/shop", label: "Go to the shop" },
  },
  {
    title: "Check your cart",
    body: "Change quantities or remove items. Prices are checked again so you always see the latest. Your cart stays saved on this device.",
    link: { href: "/cart", label: "Open cart" },
  },
  {
    title: "Checkout",
    body: "Fill in your name, nickname, Instagram, email and mobile number. Choose J&T shipping (enter your address) or pick-up if it's open. Add any special instructions, tick the reminders box, then tap Place order.",
  },
  {
    title: "Pay with GCash",
    body: "You'll land on your order page with the shop's GCash QR code and the exact amount. Scan and pay in the GCash app, then type the reference number and upload a screenshot of the receipt. We shrink the photo for you, and the text stays readable.",
  },
  {
    title: "Wait for verification",
    body: "Hya checks the payment against GCash. Your order changes to Paid, then Preparing. If something doesn't match, you'll see the reason and can upload a new proof on the same page.",
  },
  {
    title: "Shipping fee",
    body: "J&T shipping from Valenzuela is calculated at checkout from your province and parcel weight, so you pay once. For unusually large orders the fee may be sent later as a Balance due on your order page; pay it the same way.",
  },
  {
    title: "Track it",
    body: "Signed in? Tap Orders at the top of the page. Guest? Use your private order link, or Track order with your order number and email. You'll get a J&T tracking number once it ships.",
    link: { href: "/track", label: "Track an order" },
  },
];

const FAQ = [
  ["Where is my order number?", "On your order page, e.g. HYA-261201-AB12. It's also listed under Orders when you're signed in."],
  ["My payment was rejected. What now?", "Open your order. You'll see why, plus a form to submit a new reference number and screenshot."],
  ["What does “pre-order” mean?", "The item is made especially for you after you pay. The product page shows the expected ship date if there is one."],
  ["Can I cancel or get a refund?", "Confirmed and paid orders are non-refundable. Message Hya on chat or Instagram if something went wrong."],
  ["How does chat work?", "Tap the Chat button at the bottom right (you need to be signed in). Messages disappear 24 hours after they're sent, so keep important details in your order."],
];

export default async function HelpPage() {
  const settings = await getSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 pb-10 pt-10 sm:px-6">
      <p className="eyebrow flex items-center gap-2"><Flower className="h-3.5 w-3.5" /> Help</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">How to order</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Eight cozy steps from browsing to your parcel. ♡</p>

      <ol className="mt-10 space-y-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="card flex gap-5 p-5 sm:p-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush font-display text-xl text-rose-deep">{i + 1}</span>
            <div>
              <h2 className="font-display text-xl">{s.title}</h2>
              <p className="mt-1 leading-relaxed text-ink/80">{s.body}</p>
              {s.link && (
                <Link href={s.link.href} className="mt-2 inline-block text-sm font-bold text-rose-deep underline underline-offset-4">
                  {s.link.label} →
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-16 font-display text-3xl">Questions</h2>
      <div className="mt-5 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group p-5">
            <summary className="cursor-pointer list-none font-semibold marker:hidden">
              <span className="mr-2 text-rose-deep transition group-open:rotate-45 inline-block">+</span>
              {q}
            </summary>
            <p className="mt-2 pl-5 leading-relaxed text-ink/80">{a}</p>
          </details>
        ))}
      </div>

      <div className="mt-12 rounded-[var(--radius-card)] bg-mint p-6 text-center">
        <p className="font-display text-xl">Still stuck?</p>
        <p className="mt-1 text-sm">
          Use the Chat button, or message{" "}
          <a href={`https://instagram.com/${settings.instagram_handle}`} target="_blank" rel="noreferrer" className="font-bold underline">
            @{settings.instagram_handle}
          </a>{" "}
          on Instagram.
        </p>
      </div>
    </div>
  );
}
