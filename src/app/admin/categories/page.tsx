import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/activity";
import { slugify } from "@/lib/format";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata = { title: "Categories" };

async function saveCategory(formData: FormData) {
  "use server";
  const { user } = await assertAdmin();
  const id = z.string().uuid().optional().or(z.literal("")).parse(formData.get("id") ?? "");
  const name = z.string().trim().min(1).max(60).parse(formData.get("name"));
  const sort_order = Number(formData.get("sort_order") ?? 0) || 0;
  const is_active = formData.get("is_active") === "on";
  const row = { name, slug: slugify(String(formData.get("slug") || name)), sort_order, is_active };
  const admin = createAdminClient();
  const { error } = id ? await admin.from("categories").update(row).eq("id", id) : await admin.from("categories").insert(row);
  if (error) throw new Error(error.code === "23505" ? "Slug already exists" : error.message);
  await logActivity(user.id, id ? "category.update" : "category.create", "category", id || null, row);
  revalidatePath("/", "layout");
}

async function deleteCategory(formData: FormData) {
  "use server";
  const { user } = await assertAdmin();
  const id = z.string().uuid().parse(formData.get("id"));
  const admin = createAdminClient();
  await admin.from("categories").delete().eq("id", id);
  await logActivity(user.id, "category.delete", "category", id);
  revalidatePath("/", "layout");
}

export default async function CategoriesPage() {
  const supabase = await createClient();
  const [{ data: cats }, { data: counts }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("products").select("category_id"),
  ]);
  const countFor = (id: string) => (counts ?? []).filter((c) => c.category_id === id).length;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="eyebrow">Catalog</p>
        <h1 className="font-display text-3xl">Categories</h1>
      </div>
      <div className="card divide-y divide-line">
        {(cats ?? []).map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2 p-4">
            <form action={saveCategory} className="flex flex-1 flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={c.id} />
              <input name="name" defaultValue={c.name} className="input w-48 py-2" aria-label="Name" />
              <input name="slug" defaultValue={c.slug} className="input w-40 py-2 font-mono text-xs" aria-label="Slug" />
              <input name="sort_order" type="number" defaultValue={c.sort_order} className="input w-20 py-2" aria-label="Sort" />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="is_active" defaultChecked={c.is_active} /> Visible</label>
              <SubmitButton className="btn-ghost py-1.5">Save</SubmitButton>
              <span className="text-xs text-muted">{countFor(c.id)} products</span>
            </form>
            <form action={deleteCategory}>
              <input type="hidden" name="id" value={c.id} />
              <SubmitButton className="text-xs font-bold text-muted hover:text-danger" pendingText="…">Delete</SubmitButton>
            </form>
          </div>
        ))}
      </div>
      <form action={saveCategory} className="card flex flex-wrap items-end gap-2 p-4">
        <div>
          <label className="label">New category</label>
          <input name="name" required className="input w-56 py-2" placeholder="e.g. Journaling Charms" />
        </div>
        <input type="hidden" name="is_active" value="on" />
        <input name="sort_order" type="number" defaultValue={(cats?.length ?? 0) + 1} className="input w-20 py-2" aria-label="Sort" />
        <SubmitButton className="btn-primary">Add</SubmitButton>
      </form>
    </div>
  );
}
