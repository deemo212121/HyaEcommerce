import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Category, Product, StoreSettings } from "@/lib/types";

export const PRODUCT_SELECT =
  "*, categories(id,name,slug), product_variants(*), product_images(*)";

function sortProduct(p: Product): Product {
  p.product_variants = (p.product_variants ?? [])
    .filter((v) => v.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => ({ ...v, price: Number(v.price) }));
  p.product_images = (p.product_images ?? []).sort((a, b) => a.sort_order - b.sort_order);
  return p;
}

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  return data ?? [];
}

export async function getProducts(opts: { category?: string; q?: string; featured?: boolean; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase.from("products").select(PRODUCT_SELECT).eq("is_active", true);

  if (opts.category) {
    const { data: cat } = await supabase.from("categories").select("id").eq("slug", opts.category).maybeSingle();
    if (!cat) return [];
    query = query.eq("category_id", cat.id);
  }
  if (opts.q) {
    const term = opts.q.trim().slice(0, 60).replace(/[%_,()]/g, " ");
    if (term) query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
  }
  if (opts.featured) query = query.eq("is_featured", true);
  query = query.order("sort_order").order("created_at", { ascending: false });
  if (opts.limit) query = query.limit(opts.limit);

  const { data } = await query.returns<Product[]>();
  return (data ?? []).map(sortProduct).filter((p) => p.product_variants.length > 0);
}

export async function getProductBySlug(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle<Product>();
  return data ? sortProduct(data) : null;
}

export async function getSettings(): Promise<StoreSettings> {
  const supabase = await createClient();
  const { data } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle<StoreSettings>();
  return (
    data ?? {
      store_name: "From Hya",
      tagline: null,
      announcement: null,
      accepting_orders: false,
      gcash_name: null,
      gcash_number: null,
      gcash_qr_path: null,
      pickup_enabled: false,
      pickup_details: null,
      shipping_enabled: true,
      shipping_details: null,
      instagram_handle: "fromhyaa",
      contact_email: null,
    }
  );
}
