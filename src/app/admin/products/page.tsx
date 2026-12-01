import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { formatPeso } from "@/lib/format";
import { publicImageUrl } from "@/lib/storage";
import type { Product } from "@/lib/types";
import { toggleProduct } from "./actions";

export const metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("*, categories(id,name,slug), product_variants(*), product_images(*)")
    .order("sort_order")
    .order("created_at", { ascending: false });
  if (q) query = query.ilike("name", `%${q.replace(/[%_,()]/g, " ")}%`);
  if (status === "active") query = query.eq("is_active", true);
  if (status === "hidden") query = query.eq("is_active", false);
  if (status === "preorder") query = query.eq("is_preorder", true);
  const { data } = await query.returns<Product[]>();
  const products = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="font-display text-3xl">Products</h1>
          <p className="text-sm text-muted">{products.length} shown</p>
        </div>
        <Link href="/admin/products/new" className="btn-primary">+ New product</Link>
      </div>

      <form className="flex flex-wrap gap-2" action="/admin/products">
        <input name="q" defaultValue={q} placeholder="Search products" className="input w-64 py-2" />
        <select name="status" defaultValue={status} className="input w-auto py-2">
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="hidden">Hidden</option>
          <option value="preorder">Pre-order</option>
        </select>
        <button className="btn-ghost">Filter</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-5 py-3">Product</th>
              <th className="px-3 py-3">Category</th>
              <th className="px-3 py-3">Price</th>
              <th className="px-3 py-3">Variants</th>
              <th className="px-3 py-3">Stock</th>
              <th className="px-5 py-3 text-right">Visible</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => {
              const prices = p.product_variants.map((v) => Number(v.price));
              const tracked = p.product_variants.filter((v) => v.stock !== null);
              const stock = tracked.reduce((n, v) => n + (v.stock ?? 0), 0);
              const cover = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
              return (
                <tr key={p.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
                        {cover && <Image src={publicImageUrl(cover.path)!} alt="" fill sizes="48px" className="object-cover" />}
                      </span>
                      <span>
                        <span className="font-semibold hover:underline">{p.name}</span>
                        <span className="mt-0.5 flex gap-1">
                          {p.is_preorder && <span className="text-[10px] font-bold uppercase text-rose-deep">Pre-order</span>}
                          {p.is_featured && <span className="text-[10px] font-bold uppercase text-sage-deep">Featured</span>}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-muted">{p.categories?.name ?? "—"}</td>
                  <td className="px-3 py-3 tabular-nums">
                    {prices.length ? (Math.min(...prices) === Math.max(...prices) ? formatPeso(prices[0]) : `${formatPeso(Math.min(...prices))}–${formatPeso(Math.max(...prices))}`) : "—"}
                  </td>
                  <td className="px-3 py-3 tabular-nums">{p.product_variants.length}</td>
                  <td className="px-3 py-3">
                    {tracked.length === 0 ? (
                      <span className="text-muted">Made to order</span>
                    ) : (
                      <span className={stock === 0 ? "font-bold text-danger" : stock <= 5 ? "font-bold text-rose-deep" : ""}>{stock}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <form action={toggleProduct}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="active" value={String(!p.is_active)} />
                      <button
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${p.is_active ? "bg-sage-deep" : "bg-line"}`}
                        aria-label={p.is_active ? "Hide product" : "Show product"}
                      >
                        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${p.is_active ? "translate-x-5" : "translate-x-0.5"}`} />
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {products.length === 0 && <p className="p-8 text-center text-muted">No products yet.</p>}
      </div>
    </div>
  );
}
