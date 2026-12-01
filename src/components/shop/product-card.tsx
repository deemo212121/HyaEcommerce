import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { formatPeso } from "@/lib/format";
import { publicImageUrl } from "@/lib/storage";
import { isSoldOut, priceRange } from "@/lib/product-utils";
import { Flower } from "@/components/ui/flower";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const img = publicImageUrl(product.product_images[0]?.path);
  const hover = publicImageUrl(product.product_images[1]?.path);
  const { min, max } = priceRange(product);
  const soldOut = isSoldOut(product);

  return (
    <Link href={`/product/${product.slug}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
        {img ? (
          <>
            <Image
              src={img}
              alt={product.product_images[0]?.alt ?? product.name}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              priority={priority}
              className={`object-cover transition duration-500 group-hover:scale-[1.03] ${hover ? "group-hover:opacity-0" : ""}`}
            />
            {hover && (
              <Image
                src={hover}
                alt=""
                fill
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover opacity-0 transition duration-500 group-hover:opacity-100"
              />
            )}
          </>
        ) : (
          <div className="grid h-full place-items-center text-rose/40">
            <Flower className="h-12 w-12" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.is_preorder && (
            <span className="rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-deep shadow-sm">
              Pre-order
            </span>
          )}
          {soldOut && (
            <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-cream">
              Sold out
            </span>
          )}
        </div>
      </div>
      <div className="mt-3 px-0.5">
        {product.categories?.name && (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{product.categories.name}</p>
        )}
        <h3 className="mt-0.5 font-display text-[17px] leading-snug text-ink group-hover:text-rose-deep">{product.name}</h3>
        <p className="mt-1 text-sm font-bold text-ink/80">
          {min === max ? formatPeso(min) : `${formatPeso(min)} – ${formatPeso(max)}`}
        </p>
      </div>
    </Link>
  );
}
