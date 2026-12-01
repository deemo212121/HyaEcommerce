import Link from "next/link";
import type { Metadata } from "next";
import { getCategories, getProducts } from "@/lib/catalog";
import { ProductCard } from "@/components/shop/product-card";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const sp = await searchParams;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const sort = typeof sp.sort === "string" ? sp.sort : "featured";

  const [categories, products] = await Promise.all([getCategories(), getProducts({ category, q })]);
  const sorted = [...products];
  const minPrice = (p: (typeof products)[number]) => Math.min(...p.product_variants.map((v) => v.price));
  if (sort === "price-asc") sorted.sort((a, b) => minPrice(a) - minPrice(b));
  if (sort === "price-desc") sorted.sort((a, b) => minPrice(b) - minPrice(a));
  if (sort === "newest") sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const current = categories.find((c) => c.slug === category);
  const qs = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { category, q, sort: sort === "featured" ? undefined : sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    const s = params.toString();
    return s ? `/shop?${s}` : "/shop";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
      <div className="flex flex-col gap-2">
        <p className="eyebrow">✿ The shop</p>
        <h1 className="font-display text-4xl sm:text-5xl">{current?.name ?? (q ? `Results for “${q}”` : "All little things")}</h1>
        <p className="text-muted">
          {sorted.length} {sorted.length === 1 ? "piece" : "pieces"}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href={qs({ category: undefined })} className={`chip shrink-0 ${!category ? "chip-active" : ""}`}>
            All
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={qs({ category: c.slug })} className={`chip shrink-0 ${category === c.slug ? "chip-active" : ""}`}>
              {c.name}
            </Link>
          ))}
        </div>
        <form action="/shop" className="flex gap-2">
          {category && <input type="hidden" name="category" value={category} />}
          <input name="q" defaultValue={q} type="search" placeholder="Search…" className="input h-10 w-full py-2 sm:w-56" aria-label="Search" />
          <select name="sort" defaultValue={sort} className="input h-10 w-auto py-2" aria-label="Sort">
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low → high</option>
            <option value="price-desc">Price: high → low</option>
          </select>
          <button className="btn-primary h-10">Go</button>
        </form>
      </div>

      {sorted.length > 0 ? (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className="mt-12 rounded-[var(--radius-card)] border border-dashed border-line p-12 text-center">
          <p className="font-display text-2xl">Nothing here yet</p>
          <p className="mt-2 text-muted">Try another category or search word.</p>
          <Link href="/shop" className="btn-ghost mt-6">Clear filters</Link>
        </div>
      )}
    </div>
  );
}
