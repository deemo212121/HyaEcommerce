"use client";

import { useActionState } from "react";
import type { Category, Product } from "@/lib/types";
import { saveProduct, type ProductFormState } from "./actions";

export function ProductForm({ product, categories }: { product?: Product; categories: Category[] }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, {});
  return (
    <form action={action} className="card space-y-4 p-6">
      <h2 className="font-display text-xl">Details</h2>
      {state.error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">{state.error}</p>}
      {state.ok && <p className="rounded-xl bg-mint px-4 py-3 text-sm font-semibold text-sage-deep">Saved ✓</p>}
      {product && <input type="hidden" name="id" value={product.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" required defaultValue={product?.name} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="category_id">Category</label>
          <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className="input">
            <option value="">— None —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="slug">URL slug</label>
          <input id="slug" name="slug" defaultValue={product?.slug} placeholder="auto from name" className="input font-mono text-sm" />
        </div>
        {!product && (
          <div>
            <label className="label" htmlFor="price">Price (₱)</label>
            <input id="price" name="price" type="number" min="0" step="0.01" required className="input" />
            <p className="mt-1 text-xs text-muted">You can add options (material, design…) after saving.</p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="sort_order">Sort order</label>
          <input id="sort_order" name="sort_order" type="number" defaultValue={product?.sort_order ?? 0} className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={6} defaultValue={product?.description} className="input" placeholder="Size, material, finish…" />
        </div>
      </div>

      <div className="flex flex-wrap gap-5 text-sm font-semibold">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={product?.is_active ?? true} /> Visible in shop</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="is_featured" defaultChecked={product?.is_featured} /> Featured on homepage</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="is_preorder" defaultChecked={product?.is_preorder} /> Pre-order item</label>
      </div>

      <div className="grid gap-4 rounded-2xl bg-blush/40 p-4 sm:grid-cols-2">
        <p className="text-sm font-bold text-rose-deep sm:col-span-2">Pre-order settings (used when “Pre-order item” is ticked)</p>
        <div>
          <label className="label" htmlFor="preorder_ships_on">Expected ship date</label>
          <input id="preorder_ships_on" name="preorder_ships_on" type="date" defaultValue={product?.preorder_ships_on ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="preorder_note">Note for customers</label>
          <input id="preorder_note" name="preorder_note" defaultValue={product?.preorder_note ?? ""} placeholder="Made especially for you after ordering" className="input" />
        </div>
      </div>

      <button disabled={pending} className="btn-primary">{pending ? "Saving…" : product ? "Save details" : "Create product"}</button>
    </form>
  );
}
