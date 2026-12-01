import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/catalog";

export const metadata = { title: "Setup guide" };

type Check = { done: boolean; title: string; body: string; href?: string; cta?: string; manual?: boolean };

export default async function GuidePage() {
  const supabase = await createClient();
  const [settings, products, chat, admins, rates] = await Promise.all([
    getSettings(),
    supabase.from("products").select("id, is_active, product_images(id)"),
    supabase.from("chat_threads").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin"),
    supabase.from("shipping_rates").select("zone", { count: "exact", head: true }),
  ]);
  const ratesReady = !rates.error && (rates.count ?? 0) > 0;
  const list = products.data ?? [];
  const noPhotos = list.filter((p) => p.is_active && p.product_images.length === 0).length;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";

  const checks: Check[] = [
    {
      done: Boolean(settings.gcash_qr_path),
      title: "Upload your GCash QR code",
      body: "Customers scan this on their order page. In GCash: Profile → My QR → Download, then upload it here.",
      href: "/admin/settings",
      cta: "Store settings",
    },
    {
      done: Boolean(settings.gcash_name && settings.gcash_number),
      title: "Add your GCash account name and number",
      body: "Shown under the QR so customers can double-check who they're paying.",
      href: "/admin/settings",
      cta: "Store settings",
    },
    {
      done: Boolean(settings.shipping_enabled ? settings.shipping_details : settings.pickup_details),
      title: "Set delivery options",
      body: "Turn J&T shipping and/or pick-up on or off and write the note customers see at checkout (e.g. when shipping starts, pick-up place and date).",
      href: "/admin/settings",
      cta: "Store settings",
    },
    {
      done: ratesReady,
      title: "Enter your J&T shipping rates",
      body: rates.error
        ? "Run supabase/migrations/3.sql in Supabase → SQL Editor first, then fill in the rate table."
        : "Copy your prices per zone and weight from your J&T receipt or rate calculator. Customers then pay items + shipping in one go, so there's no second payment.",
      href: rates.error ? undefined : "/admin/shipping",
      cta: "Shipping",
    },
    {
      done: list.length > 0 && noPhotos === 0,
      title: "Review products, prices and photos",
      body:
        list.length === 0
          ? "No products yet. Add your first one."
          : noPhotos > 0
            ? `${noPhotos} visible product(s) have no photo.`
            : `${list.length} products look good. Check the 3 notes in the requirements doc (DS09 code, Word Set types, Mood & Weather description).`,
      href: "/admin/products",
      cta: "Products",
    },
    {
      done: !chat.error,
      title: "Turn on live chat",
      body: chat.error
        ? "Run supabase/migrations/2.sql in Supabase → SQL Editor. It creates the chat tables and the job that clears messages after 24 hours."
        : "Chat is ready. Customers see a Chat button. Reply from Live chat.",
      href: chat.error ? undefined : "/admin/chat",
      cta: "Live chat",
    },
    {
      done: (admins.count ?? 0) > 0,
      title: "Change your temporary password",
      body: "If your account was created with a temporary password, change it now. To add another admin, run: npm run create-admin -- their@email.com",
      href: "/account/password",
      cta: "Change password",
      manual: true,
    },
    {
      done: false,
      manual: true,
      title: "Point Supabase Auth to your site",
      body: "Supabase → Authentication → URL Configuration: set Site URL to your domain and add https://YOUR-DOMAIN/auth/callback to Redirect URLs. Without this, sign-up confirmation and password-reset emails link to the wrong place.",
    },
    {
      done: siteUrl.startsWith("https://"),
      title: "Go live on Cloudflare",
      body: "npx wrangler login → npx wrangler secret put SUPABASE_SECRET_KEY → npm run deploy. Then add your domain in Cloudflare → Workers → from-hya-shop → Domains & Routes, and set NEXT_PUBLIC_SITE_URL to it.",
    },
    {
      done: settings.accepting_orders && Boolean(settings.gcash_qr_path),
      title: "Open the shop",
      body: "Tick “Accepting orders” in Store settings, place one small test order yourself, approve the payment, and walk it through to Completed.",
      href: "/admin/settings",
      cta: "Store settings",
    },
  ];
  const doneCount = checks.filter((c) => c.done).length;

  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <p className="eyebrow">Welcome</p>
        <h1 className="font-display text-3xl sm:text-4xl">Setup guide</h1>
        <p className="mt-2 text-muted">Get the shop ready, then learn the daily routine. Steps tick off by themselves as you finish them.</p>
      </div>

      <a href="/admin/guide/demo" className="card flex items-center justify-between gap-4 bg-ink p-5 text-cream transition hover:bg-rose-deep">
        <span>
          <span className="block font-display text-xl">▶ Try the order demo</span>
          <span className="text-sm text-cream/80">Practise a pretend order: verify GCash → pack → book J&amp;T → mark shipped → delivered.</span>
        </span>
        <span className="text-2xl">→</span>
      </a>

      <section className="card p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl">1 · Setup checklist</h2>
          <span className="text-sm font-bold">{doneCount} / {checks.length}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-sage-deep transition-all" style={{ width: `${(doneCount / checks.length) * 100}%` }} />
        </div>
        <ol className="mt-6 space-y-4">
          {checks.map((c, i) => (
            <li key={c.title} className="flex gap-4">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                  c.done ? "bg-sage-deep text-white" : "border-2 border-line text-muted"
                }`}
                aria-label={c.done ? "Done" : "To do"}
              >
                {c.done ? "✓" : i + 1}
              </span>
              <div className="flex-1">
                <p className={`font-semibold ${c.done ? "text-muted line-through decoration-sage-deep/50" : ""}`}>
                  {c.title}
                  {c.manual && !c.done && <span className="ml-2 rounded bg-butter px-1.5 py-0.5 text-[10px] font-bold uppercase">manual</span>}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted">{c.body}</p>
                {c.href && (
                  <Link href={c.href} className="mt-1 inline-block text-sm font-bold text-rose-deep underline underline-offset-4">
                    {c.cta} →
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">2 · Daily routine</h2>
        <Guide
          title="Verify GCash payments"
          href="/admin/payments"
          steps={[
            "Open Payments. The Payments button in the shop header shows how many are waiting.",
            "Compare the reference number and amount with your GCash transaction history.",
            "Approve if it matches. The order moves to Paid → Preparing automatically.",
            "Reject with a short reason if it doesn't (e.g. “amount is ₱50 short”). The customer sees it and can resubmit.",
          ]}
        />
        <Guide
          title="Fulfil orders"
          href="/admin/orders?fulfillment=preparing"
          steps={[
            "Approving a payment moves the order to Preparing automatically. Unpaid orders stay locked: they can't be prepared or shipped.",
            "Shipping is normally included at checkout. If the real J&T fee differs (or the order said “invoiced later”), edit the shipping fee on the order. If it's already paid, the customer is asked for the balance.",
            "Orders → Paid · to ship: after dropping it at J&T, press Mark as shipped and enter the tracking number (required). The customer sees it on their progress tracker.",
            "Mark as delivered / completed when it arrives or is picked up. Made a mistake? Use Undo to go back one step.",
          ]}
        />
        <Guide
          title="Answer chats"
          href="/admin/chat"
          steps={[
            "Live chat updates instantly. Bold names have unread messages.",
            "Tap Their orders to jump to that customer's orders.",
            "Messages disappear 24 hours after they're sent. Put anything important (e.g. a promised discount) in the order's Private notes or post an update on the order.",
          ]}
        />
        <Guide
          title="Cancel an order"
          steps={[
            "Open the order → Cancel order, with a reason. Stock goes back automatically.",
            "If they had paid, use Mark as refunded once you've sent the money back.",
          ]}
        />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">3 · Managing products</h2>
        <Guide
          title="Add a product"
          href="/admin/products/new"
          steps={[
            "Products → New product. Enter the name, category and base price, then save.",
            "Add photos. They're resized to small WebP files automatically. Hover a photo to make it the cover or delete it.",
            "Options: type option names like “Material” or “Set, Type”, press Apply, enter values (e.g. “Vinyl Glossy, Vinyl Matte”), then Generate variants.",
            "Set each variant's price. Leave Stock empty for made-to-order, or type a number to track inventory.",
            "Save variants.",
          ]}
        />
        <Guide
          title="Pre-orders"
          steps={[
            "Tick “Pre-order item” on the product and add an expected ship date and note.",
            "Orders containing pre-order items are tagged. Filter them with Pre-orders only on the Orders page.",
          ]}
        />
        <Guide
          title="Hide, feature or sort"
          href="/admin/products"
          steps={[
            "Use the toggle in the product list to hide or show a product without deleting it.",
            "Tick “Featured” to show it on the homepage. A lower Sort order puts it earlier.",
            "Categories has rename, reorder, and add/remove options.",
          ]}
        />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">4 · Reports &amp; records</h2>
        <Guide
          title="Dashboard, export and history"
          href="/admin"
          steps={[
            "Dashboard shows money collected, orders, payments waiting, best sellers and low stock.",
            "Orders → Export CSV downloads whatever is currently filtered (opens in Excel or Google Sheets).",
            "Sleeping history: finished or abandoned orders with no activity for 7 days go to sleep every night at 3 AM so the lists stay short. Find them under ☾ Sleeping history. Any change wakes them up.",
            "Activity log records every admin action. Entries older than 7 days move to the sleeping log.",
          ]}
        />
      </section>
    </div>
  );
}

function Guide({ title, steps, href }: { title: string; steps: string[]; href?: string }) {
  return (
    <details className="card group p-5" open={false}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="font-display text-lg">{title}</span>
        <span className="text-rose-deep transition group-open:rotate-45">+</span>
      </summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink/85">
        {steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {href && (
        <Link href={href} className="mt-3 inline-block text-sm font-bold text-rose-deep underline underline-offset-4">
          Go there →
        </Link>
      )}
    </details>
  );
}
