import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";
import { SubmitButton } from "@/components/ui/submit-button";
import { ProductForm } from "../product-form";
import { VariantEditor } from "../variant-editor";
import { ImageManager } from "../image-manager";
import { deleteProduct } from "../actions";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase.from("products").select("*, product_variants(*), product_images(*)").eq("id", id).maybeSingle<Product>(),
    supabase.from("categories").select("*").order("sort_order"),
  ]);
  if (!product) notFound();

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/products" className="text-sm text-muted hover:text-ink">← Products</Link>
          <h1 className="mt-1 font-display text-3xl">{product.name}</h1>
        </div>
        <a href={`/product/${product.slug}`} target="_blank" className="btn-ghost">View in shop ↗</a>
      </div>
      {sp.created && <p className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-sage-deep">Product created — now add photos and options.</p>}

      <ImageManager productId={product.id} images={product.product_images} />
      <VariantEditor key={product.product_variants.map((v) => v.id + v.updated_at).join()} productId={product.id} optionNames={product.option_names} variants={product.product_variants.map((v) => ({ ...v, price: Number(v.price) }))} />
      <ProductForm product={product} categories={categories ?? []} />

      <form action={deleteProduct} className="card flex flex-wrap items-center justify-between gap-3 border-danger/30 p-5">
        <input type="hidden" name="id" value={product.id} />
        <p className="text-sm text-muted">Deleting removes the product and its photos. Past orders keep their item names. To just hide it, untick “Visible in shop”.</p>
        <SubmitButton className="btn-danger" pendingText="Deleting…">Delete product</SubmitButton>
      </form>
    </div>
  );
}
