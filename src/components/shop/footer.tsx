import Link from "next/link";
import { Flower } from "@/components/ui/flower";

export function Footer({ instagram, email }: { instagram?: string | null; email?: string | null }) {
  return (
    <footer className="mt-24 border-t border-line bg-paper">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Flower className="h-5 w-5 text-rose" />
            <span className="font-display text-xl font-semibold">From Hya</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            A lifestyle &amp; hobby shop for slow days, soft stories, and little things made with love.
          </p>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-3">Shop</p>
          <ul className="space-y-2 text-ink/80">
            <li><Link href="/shop" className="hover:text-rose-deep">All products</Link></li>
            <li><Link href="/help" className="hover:text-rose-deep">How to order</Link></li>
            <li><Link href="/track" className="hover:text-rose-deep">Track an order</Link></li>
            <li><Link href="/account" className="hover:text-rose-deep">My account</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="eyebrow mb-3">Say hello</p>
          <ul className="space-y-2 text-ink/80">
            {instagram && (
              <li>
                <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" className="hover:text-rose-deep">
                  Instagram @{instagram}
                </a>
              </li>
            )}
            {email && (
              <li>
                <a href={`mailto:${email}`} className="hover:text-rose-deep">{email}</a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">
        Confirmed and paid orders are non-refundable · Made with ♡ in Valenzuela
      </div>
    </footer>
  );
}
