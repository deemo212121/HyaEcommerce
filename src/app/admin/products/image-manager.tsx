"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ProductImage } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { compressImage, PRODUCT_IMAGE_OPTS } from "@/lib/images";
import { publicImageUrl } from "@/lib/storage";
import { SubmitButton } from "@/components/ui/submit-button";
import { addProductImages, deleteProductImage, makeCoverImage } from "./actions";

export function ImageManager({ productId, images }: { productId: string; images: ProductImage[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 10);
    e.target.value = "";
    if (!files.length) return;
    setError(null);
    const supabase = createClient();
    const paths: string[] = [];
    try {
      for (const [i, file] of files.entries()) {
        setBusy(`Compressing & uploading ${i + 1} of ${files.length}…`);
        const small = await compressImage(file, PRODUCT_IMAGE_OPTS);
        const ext = small.type === "image/webp" ? "webp" : small.type === "image/png" ? "png" : "jpg";
        const path = `${productId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("product-images").upload(path, small, {
          contentType: small.type,
          cacheControl: "31536000",
        });
        if (upErr) throw upErr;
        paths.push(path);
      }
      await addProductImages(productId, paths);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      if (paths.length) await addProductImages(productId, paths).catch(() => {});
    } finally {
      setBusy(null);
    }
  }

  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <section className="card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl">Photos</h2>
          <p className="text-xs text-muted">Resized to 1200px WebP before upload — small and still crisp. First photo is the cover.</p>
        </div>
        <label className="btn-primary cursor-pointer">
          {busy ? "Uploading…" : "+ Add photos"}
          <input type="file" accept="image/*" multiple onChange={onFiles} className="sr-only" disabled={Boolean(busy)} />
        </label>
      </div>
      {busy && <p className="text-sm text-muted">{busy}</p>}
      {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {sorted.map((img, i) => (
          <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-white">
            <Image src={publicImageUrl(img.path)!} alt="" fill sizes="160px" className="object-cover" />
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold text-cream">Cover</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-ink/70 p-1.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
              {i !== 0 ? (
                <form action={makeCoverImage}>
                  <input type="hidden" name="image_id" value={img.id} />
                  <SubmitButton className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-bold" pendingText="…">Cover</SubmitButton>
                </form>
              ) : <span />}
              <form action={deleteProductImage}>
                <input type="hidden" name="image_id" value={img.id} />
                <SubmitButton className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white" pendingText="…">Delete</SubmitButton>
              </form>
            </div>
          </div>
        ))}
      </div>
      {sorted.length === 0 && <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">No photos yet.</p>}
    </section>
  );
}
