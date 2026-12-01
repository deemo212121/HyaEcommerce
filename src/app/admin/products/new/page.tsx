import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "../product-form";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("*").order("sort_order");
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/products" className="text-sm text-muted hover:text-ink">← Products</Link>
        <h1 className="mt-1 font-display text-3xl">New product</h1>
      </div>
      <ProductForm categories={categories ?? []} />
    </div>
  );
}
