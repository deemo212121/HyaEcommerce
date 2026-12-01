"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";
import { slugify } from "@/lib/format";

function refreshCatalog(productId?: string, slug?: string) {
  revalidatePath("/", "layout");
  if (productId) revalidatePath(`/admin/products/${productId}`);
  if (slug) revalidatePath(`/product/${slug}`);
}

const productSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Name is required").max(120),
  slug: z.string().trim().max(80).optional(),
  description: z.string().max(4000).default(""),
  category_id: z.string().uuid().optional().or(z.literal("")),
  sort_order: z.coerce.number().int().default(0),
  is_active: z.boolean(),
  is_featured: z.boolean(),
  is_preorder: z.boolean(),
  preorder_note: z.string().trim().max(300).optional(),
  preorder_ships_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  price: z.coerce.number().min(0).optional(),
});

export type ProductFormState = { error?: string; ok?: boolean };

export async function saveProduct(_: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { user } = await assertAdmin();
  const parsed = productSchema.safeParse({
    ...Object.fromEntries(formData),
    is_active: formData.get("is_active") === "on",
    is_featured: formData.get("is_featured") === "on",
    is_preorder: formData.get("is_preorder") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;

  const row = {
    name: p.name,
    slug: slugify(p.slug || p.name) || `product-${Date.now()}`,
    description: p.description,
    category_id: p.category_id || null,
    sort_order: p.sort_order,
    is_active: p.is_active,
    is_featured: p.is_featured,
    is_preorder: p.is_preorder,
    preorder_note: p.is_preorder ? p.preorder_note || null : null,
    preorder_ships_on: p.is_preorder ? p.preorder_ships_on || null : null,
  };

  const admin = createAdminClient();
  if (p.id) {
    const { error } = await admin.from("products").update(row).eq("id", p.id);
    if (error) return { error: error.code === "23505" ? "That URL slug is already used by another product." : error.message };
    await logActivity(user.id, "product.update", "product", p.id, { name: row.name });
    refreshCatalog(p.id, row.slug);
    return { ok: true };
  }

  const { data, error } = await admin.from("products").insert(row).select("id").single();
  if (error) return { error: error.code === "23505" ? "That URL slug is already used by another product." : error.message };
  await admin.from("product_variants").insert({ product_id: data.id, name: "Default", price: p.price ?? 0 });
  await logActivity(user.id, "product.create", "product", data.id, { name: row.name });
  refreshCatalog();
  redirect(`/admin/products/${data.id}?created=1`);
}

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  options: z.record(z.string(), z.string().trim().min(1).max(60)),
  price: z.number().min(0).max(1_000_000),
  stock: z.number().int().min(0).nullable(),
  max_per_order: z.number().int().min(1).max(999),
  weight_grams: z.number().int().min(0).max(50000).nullable().optional(),
  sku: z.string().trim().max(60).nullable(),
  is_active: z.boolean(),
});

export async function saveVariants(productId: string, optionNames: string[], variants: unknown[]) {
  const { user } = await assertAdmin();
  const pid = z.string().uuid().parse(productId);
  const names = z.array(z.string().trim().min(1).max(30)).max(3).parse(optionNames);
  const rows = z.array(variantSchema).min(1, "A product needs at least one variant").max(100).parse(variants);

  // Every variant must have exactly the declared options, and combos must be unique.
  const seen = new Set<string>();
  for (const v of rows) {
    const key = names.map((n) => v.options[n] ?? "").join(" / ");
    if (names.some((n) => !v.options[n])) throw new Error("Every variant needs a value for each option.");
    if (seen.has(key)) throw new Error(`Duplicate variant: ${key}`);
    seen.add(key);
  }

  const admin = createAdminClient();
  const { data: existing } = await admin.from("product_variants").select("id").eq("product_id", pid);
  const keepIds = new Set(rows.map((r) => r.id).filter(Boolean));
  const toDelete = (existing ?? []).map((e) => e.id).filter((id) => !keepIds.has(id));

  const payload = rows.map((v, i) => {
    const options = Object.fromEntries(names.map((n) => [n, v.options[n]]));
    return {
      ...(v.id ? { id: v.id } : {}),
      product_id: pid,
      options,
      name: names.length ? names.map((n) => options[n]).join(" · ") : "Default",
      price: v.price,
      stock: v.stock,
      max_per_order: v.max_per_order,
      weight_grams: v.weight_grams ?? null,
      sku: v.sku || null,
      is_active: v.is_active,
      sort_order: i,
    };
  });

  await admin.from("products").update({ option_names: names }).eq("id", pid);
  if (toDelete.length) await admin.from("product_variants").delete().in("id", toDelete);
  const updates = payload.filter((p) => "id" in p);
  const inserts = payload.filter((p) => !("id" in p));
  if (updates.length) {
    const { error } = await admin.from("product_variants").upsert(updates);
    if (error) throw new Error(error.code === "23505" ? "SKU must be unique." : error.message);
  }
  if (inserts.length) {
    const { error } = await admin.from("product_variants").insert(inserts);
    if (error) throw new Error(error.code === "23505" ? "SKU must be unique." : error.message);
  }

  await logActivity(user.id, "product.variants", "product", pid, { count: rows.length, options: names });
  refreshCatalog(pid);
}

export async function addProductImages(productId: string, paths: string[]) {
  const { user } = await assertAdmin();
  const pid = z.string().uuid().parse(productId);
  const clean = z.array(z.string().regex(new RegExp(`^${pid}/[\\w-]+\\.(webp|jpg|png)$`))).max(20).parse(paths);
  const admin = createAdminClient();
  const { count } = await admin.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", pid);
  await admin.from("product_images").insert(clean.map((path, i) => ({ product_id: pid, path, sort_order: (count ?? 0) + i })));
  await logActivity(user.id, "product.images.add", "product", pid, { count: clean.length });
  refreshCatalog(pid);
}

export async function deleteProductImage(formData: FormData) {
  const { user } = await assertAdmin();
  const id = z.string().uuid().parse(formData.get("image_id"));
  const admin = createAdminClient();
  const { data: img } = await admin.from("product_images").delete().eq("id", id).select("path, product_id").single();
  if (img) {
    await admin.storage.from("product-images").remove([img.path]);
    await logActivity(user.id, "product.images.delete", "product", img.product_id);
    refreshCatalog(img.product_id);
  }
}

export async function makeCoverImage(formData: FormData) {
  await assertAdmin();
  const id = z.string().uuid().parse(formData.get("image_id"));
  const admin = createAdminClient();
  const { data: img } = await admin.from("product_images").select("product_id").eq("id", id).single();
  if (!img) return;
  const { data: all } = await admin.from("product_images").select("id").eq("product_id", img.product_id).order("sort_order");
  const ordered = [id, ...(all ?? []).map((a) => a.id).filter((x) => x !== id)];
  await Promise.all(ordered.map((imgId, i) => admin.from("product_images").update({ sort_order: i }).eq("id", imgId)));
  refreshCatalog(img.product_id);
}

export async function toggleProduct(formData: FormData) {
  const { user } = await assertAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const active = formData.get("active") === "true";
  const admin = createAdminClient();
  await admin.from("products").update({ is_active: active }).eq("id", id);
  await logActivity(user.id, active ? "product.enable" : "product.disable", "product", id);
  refreshCatalog(id);
}

export async function deleteProduct(formData: FormData) {
  const { user } = await assertAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const admin = createAdminClient();
  const { data: imgs } = await admin.from("product_images").select("path").eq("product_id", id);
  const { data: p } = await admin.from("products").delete().eq("id", id).select("name").single();
  if (imgs?.length) await admin.storage.from("product-images").remove(imgs.map((i) => i.path));
  await logActivity(user.id, "product.delete", "product", id, { name: p?.name });
  refreshCatalog();
  redirect("/admin/products");
}
