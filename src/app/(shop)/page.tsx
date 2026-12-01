import Link from "next/link";
import Image from "next/image";
import { getCategories, getProducts, getSettings } from "@/lib/catalog";
import { publicImageUrl } from "@/lib/storage";
import { ProductCard } from "@/components/shop/product-card";
import { Flower } from "@/components/ui/flower";

export default async function HomePage() {
  const [categories, products, settings] = await Promise.all([getCategories(), getProducts(), getSettings()]);
  const featured = products.filter((p) => p.is_featured);
  const showcase = (featured.length >= 4 ? featured : products).slice(0, 8);
  const heroImages = products.flatMap((p) => p.product_images.slice(0, 1)).slice(0, 3);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-20">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Flower className="h-3.5 w-3.5" /> Stationery · Washi · Keepsakes
            </p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] tracking-tight text-ink sm:text-6xl">
              Little things for <em className="text-rose-deep">slow days</em> &amp; soft stories.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              {settings.tagline ??
                "A lifestyle & hobby shop for slow days, soft stories, and little things made with love."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-primary h-12 px-7 text-base">
                Shop the collection
              </Link>
              <Link href="/signup" className="btn-ghost h-12 px-7 text-base">
                Create an account
              </Link>
            </div>
            {!settings.accepting_orders && (
              <p className="mt-5 inline-block rounded-full bg-butter px-4 py-2 text-sm font-semibold">
                Orders are paused for now — check back soon ♡
              </p>
            )}
          </div>

          <div className="relative mx-auto h-[360px] w-full max-w-md sm:h-[420px]">
            {heroImages.map((img, i) => (
              <div
                key={img.id}
                className={`absolute overflow-hidden rounded-[1.5rem] border-[6px] border-paper bg-white shadow-[var(--shadow-soft)] ${
                  ["left-0 top-6 h-56 w-44 -rotate-6 sm:h-64 sm:w-52", "right-0 top-0 h-60 w-48 rotate-3 sm:h-72 sm:w-56", "bottom-0 left-1/4 h-48 w-52 -rotate-1 sm:h-56 sm:w-60"][i]
                }`}
              >
                <Image src={publicImageUrl(img.path)!} alt="" fill sizes="240px" className="object-cover" priority={i === 0} />
              </div>
            ))}
            {heroImages.length === 0 && (
              <div className="grid h-full place-items-center rounded-[2rem] bg-blush text-rose">
                <Flower className="h-24 w-24" />
              </div>
            )}
            <span className="absolute -right-2 bottom-10 rotate-6 rounded-full bg-sage-deep px-4 py-2 font-display text-sm italic text-white shadow-md">
              made with love ♡
            </span>
          </div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-end justify-between">
            <h2 className="font-display text-3xl">Browse by little joys</h2>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c, i) => (
              <Link
                key={c.id}
                href={`/shop?category=${c.slug}`}
                className={`group flex aspect-[4/3] flex-col justify-between rounded-[var(--radius-card)] border border-line p-4 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)] ${
                  ["bg-blush", "bg-mint", "bg-butter", "bg-paper", "bg-blush", "bg-mint"][i % 6]
                }`}
              >
                <Flower className="h-5 w-5 text-rose-deep/70 transition group-hover:rotate-45" />
                <span className="font-display text-lg leading-tight">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Products */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Thoughtfully curated</p>
            <h2 className="mt-2 font-display text-3xl">Find little joys in every piece</h2>
          </div>
          <Link href="/shop" className="hidden text-sm font-bold text-rose-deep underline-offset-4 hover:underline sm:block">
            View all →
          </Link>
        </div>
        {showcase.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {showcase.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-muted">
            New pieces are on their way ✿
          </p>
        )}
        <div className="mt-10 text-center sm:hidden">
          <Link href="/shop" className="btn-ghost">View all products</Link>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto mt-24 max-w-6xl px-4 sm:px-6">
        <div className="card grid gap-8 p-8 sm:p-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <p className="eyebrow">How ordering works</p>
            <h2 className="mt-2 font-display text-2xl">Simple &amp; cozy</h2>
          </div>
          {[
            ["Pick your pieces", "Choose designs, finishes and quantities. Your cart is saved on this device."],
            ["Pay with GCash", "Scan the shop QR, then upload your screenshot and reference number."],
            ["We prepare it with love", "Hya verifies your payment and you can track every step from your order page."],
          ].map(([title, body], i) => (
            <div key={title}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-blush font-display text-lg text-rose-deep">{i + 1}</span>
              <h3 className="mt-3 font-display text-lg">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
