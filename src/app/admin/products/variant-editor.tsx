"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Variant } from "@/lib/types";
import { saveVariants } from "./actions";

type Row = {
  key: string;
  id?: string;
  options: Record<string, string>;
  price: string;
  stock: string;
  max_per_order: string;
  weight: string;
  sku: string;
  is_active: boolean;
};

const toRow = (v: Variant): Row => ({
  key: v.id,
  id: v.id,
  options: v.options ?? {},
  price: String(v.price),
  stock: v.stock === null ? "" : String(v.stock),
  max_per_order: String(v.max_per_order),
  weight: v.weight_grams == null ? "" : String(v.weight_grams),
  sku: v.sku ?? "",
  is_active: v.is_active,
});

let tmp = 0;

export function VariantEditor({ productId, optionNames: initialNames, variants }: { productId: string; optionNames: string[]; variants: Variant[] }) {
  const [names, setNames] = useState<string[]>(initialNames);
  const [rows, setRows] = useState<Row[]>(variants.sort((a, b) => a.sort_order - b.sort_order).map(toRow));
  const [namesInput, setNamesInput] = useState(initialNames.join(", "));
  const [bulk, setBulk] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function applyNames() {
    const next = namesInput.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
    setNames(next);
    setRows((rs) => rs.map((r) => ({ ...r, options: Object.fromEntries(next.map((n) => [n, r.options[n] ?? ""])) })));
  }

  function generate() {
    // bulk: { Material: "Glossy, Matte" } → cartesian product, keeping existing rows
    const lists = names.map((n) => (bulk[n] ?? "").split(",").map((s) => s.trim()).filter(Boolean));
    if (lists.some((l) => l.length === 0)) return setMsg({ text: "Enter values for every option first." });
    let combos: Record<string, string>[] = [{}];
    names.forEach((n, i) => {
      combos = combos.flatMap((c) => lists[i].map((v) => ({ ...c, [n]: v })));
    });
    const base = rows[0];
    setRows((rs) => {
      const has = (o: Record<string, string>) => rs.some((r) => names.every((n) => r.options[n] === o[n]));
      const added = combos.filter((c) => !has(c)).map((c) => ({
        key: `new-${tmp++}`,
        options: c,
        price: base?.price ?? "0",
        stock: "",
        max_per_order: base?.max_per_order ?? "10",
        weight: base?.weight ?? "",
        sku: "",
        is_active: true,
      }));
      // drop a lone placeholder row with empty options
      const kept = rs.filter((r) => names.every((n) => r.options[n]));
      return [...kept, ...added];
    });
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function save() {
    setMsg(null);
    start(async () => {
      try {
        await saveVariants(
          productId,
          names,
          rows.map((r) => ({
            id: r.id,
            options: r.options,
            price: Number(r.price),
            stock: r.stock === "" ? null : Number(r.stock),
            max_per_order: Number(r.max_per_order) || 10,
            weight_grams: r.weight === "" ? null : Number(r.weight),
            sku: r.sku || null,
            is_active: r.is_active,
          })),
        );
        setMsg({ ok: true, text: "Variants saved ✓" });
        router.refresh();
      } catch (e) {
        setMsg({ text: e instanceof Error ? e.message : "Could not save" });
      }
    });
  }

  return (
    <section className="card space-y-5 p-6">
      <div>
        <h2 className="font-display text-xl">Options, prices &amp; inventory</h2>
        <p className="mt-1 text-sm text-muted">
          Leave <strong>Stock</strong> empty for made-to-order (unlimited). <strong>Weight</strong> (grams, incl. its sleeve) is used for the J&amp;T fee. Leave empty to use the default. Stock is reduced automatically when an order is placed and returned if it&apos;s cancelled.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1">
          <label className="label">Option names (up to 3, comma-separated)</label>
          <input value={namesInput} onChange={(e) => setNamesInput(e.target.value)} placeholder="e.g. Material  or  Set, Type" className="input" />
        </div>
        <button type="button" onClick={applyNames} className="btn-ghost">Apply</button>
      </div>

      {names.length > 0 && (
        <div className="rounded-2xl bg-cream p-4">
          <p className="text-sm font-bold">Quick add combinations</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {names.map((n) => (
              <input
                key={n}
                value={bulk[n] ?? ""}
                onChange={(e) => setBulk({ ...bulk, [n]: e.target.value })}
                placeholder={`${n}: value1, value2`}
                className="input py-2 text-sm"
              />
            ))}
          </div>
          <button type="button" onClick={generate} className="btn-ghost mt-3 py-1.5 text-xs">Generate variants</button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted">
            <tr>
              {names.map((n) => <th key={n} className="pb-2 pr-2">{n}</th>)}
              <th className="pb-2 pr-2">Price ₱</th>
              <th className="pb-2 pr-2">Stock</th>
              <th className="pb-2 pr-2">Max / order</th>
              <th className="pb-2 pr-2">Weight g</th>
              <th className="pb-2 pr-2">SKU</th>
              <th className="pb-2 pr-2">On</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="align-top">
                {names.map((n) => (
                  <td key={n} className="py-1 pr-2">
                    <input value={r.options[n] ?? ""} onChange={(e) => update(r.key, { options: { ...r.options, [n]: e.target.value } })} className="input py-1.5 text-sm" />
                  </td>
                ))}
                <td className="py-1 pr-2"><input type="number" min="0" step="0.01" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} className="input w-24 py-1.5 text-sm" /></td>
                <td className="py-1 pr-2"><input type="number" min="0" value={r.stock} placeholder="∞" onChange={(e) => update(r.key, { stock: e.target.value })} className="input w-20 py-1.5 text-sm" /></td>
                <td className="py-1 pr-2"><input type="number" min="1" value={r.max_per_order} onChange={(e) => update(r.key, { max_per_order: e.target.value })} className="input w-20 py-1.5 text-sm" /></td>
                <td className="py-1 pr-2"><input type="number" min="0" value={r.weight} placeholder="default" onChange={(e) => update(r.key, { weight: e.target.value })} className="input w-20 py-1.5 text-sm" /></td>
                <td className="py-1 pr-2"><input value={r.sku} onChange={(e) => update(r.key, { sku: e.target.value })} className="input w-24 py-1.5 text-sm" /></td>
                <td className="py-1 pr-2 pt-3"><input type="checkbox" checked={r.is_active} onChange={(e) => update(r.key, { is_active: e.target.checked })} /></td>
                <td className="py-1 pt-2">
                  <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="text-xs font-bold text-muted hover:text-danger" disabled={rows.length === 1}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setRows((rs) => [...rs, { key: `new-${tmp++}`, options: Object.fromEntries(names.map((n) => [n, ""])), price: rs[0]?.price ?? "0", stock: "", max_per_order: "10", weight: rs[0]?.weight ?? "", sku: "", is_active: true }])}
          className="btn-ghost"
        >
          + Add variant
        </button>
        <button type="button" onClick={save} disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save variants"}</button>
        {msg && <span className={`text-sm font-semibold ${msg.ok ? "text-sage-deep" : "text-danger"}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
