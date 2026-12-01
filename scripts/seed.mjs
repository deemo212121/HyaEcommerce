// Seeds categories, products, variants and photos from scripts/seed-data.json.
// Photos are downloaded from the original Jotform, resized to 1200px WebP and
// uploaded to the `product-images` bucket.
//
// Usage: npm run seed            (skips products whose slug already exists)
//        npm run seed -- --force (re-creates seeded products)
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example)");
const force = process.argv.includes("--force");

const db = createClient(url, key, { auth: { persistSession: false } });
const data = JSON.parse(await readFile(new URL("./seed-data.json", import.meta.url), "utf8"));

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");

// Categories
const { error: catErr } = await db.from("categories").upsert(data.categories, { onConflict: "slug" });
if (catErr) throw catErr;
const { data: cats } = await db.from("categories").select("id, slug");
const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
console.log(`✓ ${cats.length} categories`);

let totalBytesIn = 0;
let totalBytesOut = 0;

for (const p of data.products) {
  const slug = slugify(p.name);
  const { data: existing } = await db.from("products").select("id").eq("slug", slug).maybeSingle();
  if (existing && !force) {
    console.log(`· skip ${p.name} (exists)`);
    continue;
  }
  if (existing && force) {
    const { data: imgs } = await db.from("product_images").select("path").eq("product_id", existing.id);
    if (imgs?.length) await db.storage.from("product-images").remove(imgs.map((i) => i.path));
    await db.from("products").delete().eq("id", existing.id);
  }

  const { data: prod, error } = await db
    .from("products")
    .insert({
      slug,
      name: p.name,
      description: p.description,
      category_id: catId[p.category] ?? null,
      option_names: p.option_names,
      is_featured: p.is_featured,
      is_preorder: p.is_preorder,
      preorder_note: p.is_preorder ? "Each piece is made especially for you after you order." : null,
      sort_order: p.sort_order,
    })
    .select("id")
    .single();
  if (error) throw error;

  const variants = p.variants.map((v, i) => ({
    product_id: prod.id,
    options: v.options,
    name: p.option_names.length ? p.option_names.map((n) => v.options[n]).join(" · ") : "Default",
    price: v.price,
    stock: v.stock,
    max_per_order: v.max_per_order,
    sort_order: i,
  }));
  const { error: vErr } = await db.from("product_variants").insert(variants);
  if (vErr) throw vErr;

  const images = [];
  for (const [i, src] of p.images.entries()) {
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const input = Buffer.from(await res.arrayBuffer());
      const out = await sharp(input)
        .rotate()
        .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .webp({ quality: 75 })
        .toBuffer();
      totalBytesIn += input.length;
      totalBytesOut += out.length;
      const path = `${prod.id}/${crypto.randomUUID()}.webp`;
      const { error: upErr } = await db.storage
        .from("product-images")
        .upload(path, out, { contentType: "image/webp", cacheControl: "31536000" });
      if (upErr) throw upErr;
      images.push({ product_id: prod.id, path, alt: p.name, sort_order: i });
    } catch (e) {
      console.warn(`  ! image ${i + 1} for ${p.name} failed: ${e.message}`);
    }
  }
  if (images.length) await db.from("product_images").insert(images);
  console.log(`✓ ${p.name} — ${variants.length} variant(s), ${images.length} photo(s)`);
}

if (totalBytesIn) {
  console.log(
    `\nPhotos: ${(totalBytesIn / 1e6).toFixed(1)} MB → ${(totalBytesOut / 1e6).toFixed(1)} MB ` +
      `(${Math.round((1 - totalBytesOut / totalBytesIn) * 100)}% smaller)`,
  );
}
